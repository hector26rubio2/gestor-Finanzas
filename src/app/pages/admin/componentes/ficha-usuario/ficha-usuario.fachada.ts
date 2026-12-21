import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiAdminRole, ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { RESOURCE_FEATURE } from '@pages/admin/componentes/permission-picker/permission-sections';
import { AdminFachada } from '@pages/admin/admin.fachada';

@Injectable()
export class FichaUsuarioFachada {
  private readonly admin = inject(AdminFachada);
  readonly i18n = inject(I18nService);
  readonly labels = this.admin.labels;
  readonly P = P;

  readonly user = signal<ApiAdminUser | null>(null);
  readonly abierta = signal<'organizacion' | 'rol' | 'permisos' | null>(null);

  readonly organizationOptions = this.admin.organizationOptions;

  readonly organizationId = computed(() => {
    const user = this.user();
    return user ? (this.admin.targetOrganizationId(user) ?? null) : null;
  });

  readonly organizationName = computed(() => {
    const id = this.organizationId();
    return this.organizationOptions().find((option) => option.value === id)?.label ?? '';
  });

  readonly roles = computed(() => this.admin.rolesOf(this.organizationId() ?? undefined));

  readonly currentOrganizationId = computed(() => {
    const user = this.user();
    return user ? (this.admin.userOrganizationId(user) ?? null) : null;
  });
  readonly currentOrganizationName = computed(() => {
    const id = this.currentOrganizationId();
    return (
      this.organizationOptions().find((option) => option.value === id)?.label ??
      this.user()?.memberships?.find((member) => member.organizationId === id)?.organizationName ??
      ''
    );
  });
  readonly currentRoles = computed(() => {
    const id = this.currentOrganizationId();
    return id && this.permite(P.administracion.roles.listar)
      ? this.admin.rolesOf(id).filter((role) => role.organizationId === id)
      : [];
  });
  readonly destinationOptions = computed(() => {
    const user = this.user();
    return user ? this.admin.organizacionesParaTraslado(user) : [];
  });
  readonly hasDestinationChoices = computed(() =>
    this.destinationOptions().some((option) => option.value !== this.currentOrganizationId()),
  );
  readonly destinationRoles = computed(() => {
    const user = this.user();
    return user ? this.admin.rolesDeTraslado(user).map((role) => ({ value: role.id, label: role.name })) : [];
  });
  readonly currentEffective = computed(() => {
    const user = this.user();
    return user ? this.admin.currentEffectivePermissions(user) : [];
  });
  readonly currentEffectiveGroups = computed(() =>
    this.agruparPermisos(this.currentEffective(), this.currentOrganizationId()),
  );

  readonly effective = computed(() => {
    const user = this.user();
    return user ? this.admin.effectivePermissions(user) : [];
  });

  readonly effectiveGroups = computed(() => this.agruparPermisos(this.effective(), this.organizationId()));

  private agruparPermisos(permisos: readonly string[], organizationId: string | null) {
    const granted = new Set(permisos);
    const flags = organizationId ? this.admin.banderas.organizationFlagsOf(organizationId) : undefined;
    const off = new Set((flags ?? []).filter((flag) => !flag.isEnabled).map((flag) => flag.key));
    return this.admin.permisos
      .groups()
      .filter((group) => !off.has(RESOURCE_FEATURE[group.name] ?? ''))
      .map((group) => ({ name: group.name, items: group.items.filter((item) => granted.has(item.code)) }))
      .filter((group) => group.items.length);
  }

  constructor() {
    effect(() => {
      const organizaciones = new Set([this.currentOrganizationId(), this.organizationId()]);
      for (const id of organizaciones) {
        if (id) {
          void untracked(() => this.admin.cargarRolesDe(id));
          void untracked(() => this.admin.banderas.cargarBanderasDe(id));
        }
      }
    });
  }

  canMoveWithRole(): boolean {
    return (
      this.permite(P.administracion.usuarios.editar) &&
      this.permite(P.administracion.usuarios.organizacion.editar) &&
      this.permite(P.administracion.roles.listar)
    );
  }

  currentRoleId(user: ApiAdminUser): string | null {
    return this.admin.userCurrentRoleIds(user)[0] ?? null;
  }

  currentRoleName(user: ApiAdminUser): string {
    const roleId = this.currentRoleId(user);
    return (
      this.currentRoles().find((role) => role.id === roleId)?.name ??
      user.memberships
        ?.find((member) => member.organizationId === this.currentOrganizationId())
        ?.roles.find((role) => role.id === roleId)?.name ??
      this.i18n.t('admin.users.directAccess')
    );
  }

  puedeCambiarRolAsignado(user: ApiAdminUser): boolean {
    return this.admin.puedeCambiarRolAsignado(user);
  }

  canPickCurrentRole(user: ApiAdminUser, role: ApiAdminRole): boolean {
    const org = this.admin.userOrganizationId(user);
    return (
      !!org &&
      !this.admin.hasPendingMove(user) &&
      this.puedeCambiarRolAsignado(user) &&
      this.admin.rolAsignable(role, org)
    );
  }

  pickCurrentRole(user: ApiAdminUser, roleId: string): void {
    this.admin.setUserCurrentRole(user, roleId);
  }

  currentRoleChanged(user: ApiAdminUser): boolean {
    const org = this.admin.userOrganizationId(user);
    return this.admin
      .changes()
      .some((change) => change.kind === 'userRoles' && change.userId === user.id && change.organizationId === org);
  }

  destinationRoleId(user: ApiAdminUser): string | null {
    return this.admin.userDestinationRoleId(user);
  }

  pickDestinationRole(user: ApiAdminUser, roleId: string): void {
    this.admin.setUserDestinationRole(user, roleId);
  }

  elegirDestino(user: ApiAdminUser, organizationId: string): void {
    this.admin.setUserDestination(user, organizationId);
  }

  cancelarTraslado(user: ApiAdminUser): void {
    this.admin.cancelarTrasladoUsuario(user);
  }

  permite(permiso: string): boolean {
    return this.admin.permite(permiso);
  }

  isUserActive(user: ApiAdminUser): boolean {
    return this.admin.isUserActive(user);
  }

  setUserActive(user: ApiAdminUser, value: boolean): void {
    this.admin.setUserActive(user, value);
  }

  targetOrganizationId(user: ApiAdminUser): string | undefined {
    return this.admin.targetOrganizationId(user);
  }

  setUserOrganization(user: ApiAdminUser, organizationId: string): void {
    this.admin.setUserOrganization(user, organizationId);
  }

  hasPendingMove(user: ApiAdminUser): boolean {
    return this.admin.hasPendingMove(user);
  }

  alternar(fila: 'organizacion' | 'rol' | 'permisos'): void {
    this.abierta.update((actual) => (actual === fila ? null : fila));
  }

  nombreDelRol(user: ApiAdminUser): string {
    const id = this.selectedRoleId(user);
    return (
      this.roles().find((role) => role.id === id)?.name ??
      (this.hasPendingMove(user) ? this.i18n.t('admin.users.drawer.noRoles') : user.roles[0]) ??
      this.i18n.t('admin.users.directAccess')
    );
  }

  selectedRoleId(user: ApiAdminUser): string | null {
    return this.admin.userRoleIds(user)[0] ?? null;
  }

  pickRole(user: ApiAdminUser, roleId: unknown): void {
    if (typeof roleId === 'string') this.admin.setUserRole(user, roleId);
  }

  tabIndexOf(user: ApiAdminUser, roleId: string, index: number): number {
    const selected = this.selectedRoleId(user);
    const hasSelected = this.roles().some((role) => role.id === selected);
    return selected === roleId || (!hasSelected && index === 0) ? 0 : -1;
  }

  onRoleKey(event: KeyboardEvent, user: ApiAdminUser, index: number): void {
    const step = ['ArrowDown', 'ArrowRight'].includes(event.key)
      ? 1
      : ['ArrowUp', 'ArrowLeft'].includes(event.key)
        ? -1
        : 0;
    if (!step) return;
    event.preventDefault();
    const roles = this.roles();
    for (let offset = 1; offset <= roles.length; offset++) {
      const next = roles[(index + step * offset + roles.length * offset) % roles.length];
      if (next.isActive) {
        this.pickRole(user, next.id);
        const buttons = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button');
        buttons?.[roles.indexOf(next)]?.focus();
        return;
      }
    }
  }

  rolesChanged(user: ApiAdminUser): boolean {
    const organizationId = this.organizationId();
    return (
      !!organizationId &&
      this.admin
        .changes()
        .some((c) => (c.kind === 'userRoles' || (c.kind === 'userOrganization' && !!c.roleId)) && c.userId === user.id)
    );
  }
}
