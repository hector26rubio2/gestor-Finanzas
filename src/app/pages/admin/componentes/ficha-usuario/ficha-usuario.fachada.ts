import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ApiAdminUser } from '@core/api';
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

  readonly effective = computed(() => {
    const user = this.user();
    return user ? this.admin.effectivePermissions(user) : [];
  });

  readonly effectiveGroups = computed(() => {
    const granted = new Set(this.effective());
    const organizationId = this.organizationId();
    const flags = organizationId ? this.admin.banderas.organizationFlagsOf(organizationId) : undefined;
    const off = new Set((flags ?? []).filter((flag) => !flag.isEnabled).map((flag) => flag.key));
    return this.admin.permisos
      .groups()
      .filter((group) => !off.has(RESOURCE_FEATURE[group.name] ?? ''))
      .map((group) => ({ name: group.name, items: group.items.filter((item) => granted.has(item.code)) }))
      .filter((group) => group.items.length);
  });

  constructor() {
    effect(() => {
      const organizationId = this.organizationId();
      if (organizationId) {
        void this.admin.cargarRolesDe(organizationId);
        void this.admin.banderas.cargarBanderasDe(organizationId);
      }
    });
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
