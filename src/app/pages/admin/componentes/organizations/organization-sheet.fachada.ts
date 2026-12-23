import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ApiAdminOrganization, ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Injectable()
export class OrganizationSheetFachada {
  private readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly P = P;

  readonly organization = signal<ApiAdminOrganization | null>(null);
  readonly managedUserId = signal<string | null>(null);
  readonly managedUser = computed(() => this.store.users().find((user) => user.id === this.managedUserId()) ?? null);
  readonly previewSize = 5;
  readonly pageSize = 20;
  readonly memberSearch = signal('');
  readonly memberPage = signal(1);
  readonly allMembersOpen = signal(false);

  readonly name = signal('');
  readonly renaming = signal(false);
  readonly query = signal('');
  readonly results = signal<readonly ApiAdminUser[]>([]);
  private queryTimer: ReturnType<typeof setTimeout> | undefined;

  readonly ambitoOrganizacion = this.caps.deOrganizacion;
  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.organizaciones.editar));
  readonly puedeAgregarMiembros = computed(() => this.caps.allows(P.administracion.usuarios.organizacion.editar));
  readonly puedeVerBanderas = computed(() => this.caps.allows(P.administracion.banderas.listar));
  readonly puedeEditarBanderas = computed(() => this.caps.allows(P.administracion.banderas.editar));

  readonly members = computed(() => {
    const org = this.organization();
    return org ? (this.store.membersOf(org.id) ?? []) : [];
  });
  readonly filteredMembers = computed(() => {
    const text = this.memberSearch().trim().toLowerCase();
    const all = [...this.members()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return text ? all.filter((member) => `${member.displayName} ${member.email}`.toLowerCase().includes(text)) : all;
  });
  readonly previewMembers = computed(() => this.filteredMembers().slice(0, this.previewSize));
  readonly pagedMembers = computed(() => {
    const start = (this.memberPage() - 1) * this.pageSize;
    return this.filteredMembers().slice(start, start + this.pageSize);
  });
  readonly pendingMembers = computed(() => {
    const org = this.organization();
    return org ? this.store.pendingMembersOf(org.id) : [];
  });
  readonly roles = computed(() => {
    const org = this.organization();
    return org ? this.store.rolesOf(org.id) : [];
  });
  readonly flags = computed(() => {
    const org = this.organization();
    return org ? (this.banderas.organizationFlagsOf(org.id) ?? []) : [];
  });
  readonly nameChanged = computed(
    () => !!this.name().trim() && this.name().trim() !== (this.organization()?.name ?? ''),
  );

  constructor() {
    effect(() => {
      const org = this.organization();
      untracked(() => {
        this.name.set(org?.name ?? '');
        this.query.set('');
        this.memberSearch.set('');
        this.memberPage.set(1);
        this.allMembersOpen.set(false);
        this.results.set([]);
        if (!org) return;
        void this.store.cargarMiembros(org.id);
        void this.store.cargarRolesDe(org.id);
        void this.banderas.cargarBanderasDe(org.id);
      });
    });
  }

  userName(id: string): string {
    return this.store.userName(id);
  }

  isActive(org: ApiAdminOrganization): boolean {
    return this.store.isOrganizationActive(org);
  }

  isDefault(org: ApiAdminOrganization): boolean {
    return this.store.isDefaultOrganization(org);
  }

  setActive(org: ApiAdminOrganization, value: boolean): void {
    this.store.setOrganizationActive(org, value);
  }

  setDefault(org: ApiAdminOrganization): void {
    this.store.setDefaultOrganization(org);
  }

  flagValue(key: string, organizationId: string | null, userId: string | null): boolean {
    return this.banderas.flagValue(key, organizationId, userId);
  }

  flagChanged(key: string, organizationId: string | null, userId: string | null): boolean {
    return this.banderas.flagChanged(key, organizationId, userId);
  }

  setFlag(key: string, organizationId: string | null, userId: string | null, value: boolean): void {
    if (this.ambitoOrganizacion() && (!organizationId || userId)) return;
    this.banderas.setFlag(key, organizationId, userId, value);
  }

  canOpenUser(userId: string): boolean {
    return this.puedeEditarUsuarios() && this.store.users().some((user) => user.id === userId);
  }

  openUser(userId: string): void {
    if (!this.canOpenUser(userId)) return;
    this.allMembersOpen.set(false);
    this.managedUserId.set(userId);
  }

  isActiveStatus(status: string): boolean {
    return status.toLowerCase() === 'active';
  }

  statusLabel(status: string): string {
    const key = status.toLowerCase();
    if (key === 'active') return this.i18n.t('admin.users.state.active');
    if (key === 'invited') return this.i18n.t('preferences.members.status.invited');
    if (['inactive', 'suspended', 'disabled'].includes(key)) return this.i18n.t('admin.users.state.inactive');
    return status;
  }

  isMember(user: ApiAdminUser, organizationId: string): boolean {
    return this.store.targetOrganizationId(user) === organizationId;
  }

  onQuery(value: string): void {
    this.query.set(value);
    clearTimeout(this.queryTimer);
    if (!value.trim()) {
      this.results.set([]);
      return;
    }
    this.queryTimer = setTimeout(async () => this.results.set(await this.store.buscarUsuarios(value.trim())), 300);
  }

  add(user: ApiAdminUser, org: ApiAdminOrganization): void {
    this.store.setUserOrganization(user, org.id);
  }

  verRoles(org: ApiAdminOrganization): void {
    this.store.organizacionId.set(org.id);
    this.store.roles.set([]);
    this.store.rolesTotal.set(0);
    this.store.rolesPage.set(1);
    this.store.tab.set('roles');
    void this.store.cargarRoles(1);
  }

  async rename(org: ApiAdminOrganization): Promise<void> {
    this.renaming.set(true);
    try {
      await this.comandos.renombrarOrganizacion(org.id, this.name().trim());
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.renameOrganizationFailedReason', { reason })
          : this.i18n.t('admin.toast.renameOrganizationFailed'),
      );
    } finally {
      this.renaming.set(false);
    }
  }

  private puedeEditarUsuarios(): boolean {
    return this.caps.allows(P.administracion.usuarios.editar);
  }
}
