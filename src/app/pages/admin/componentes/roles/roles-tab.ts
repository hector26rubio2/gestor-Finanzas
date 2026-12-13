import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES, AppStore, FEATURES } from '@core/state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminPieMovilComponent } from '@pages/admin/componentes/panel/admin-pie-movil';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { PermissionCatalogComponent } from './permission-catalog';
import { RoleSheetComponent } from './role-sheet';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Component({
  selector: 'app-admin-roles-tab',
  imports: [
    AdminPieMovilComponent,
    AdminBarraMovilComponent,
    FormsModule,
    HojaComponent,
    UiSelectComponent,
    HlmBadge,
    HlmButton,
    HlmSwitch,
    AdminGridComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    ConfirmDialogComponent,
    IconComponent,
    PagerComponent,
    RoleSheetComponent,
    PermissionCatalogComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './roles-tab.html',
})
export class RolesTabComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  readonly caps = inject(CAPABILITIES);
  readonly features = inject(FEATURES);
  private readonly app = inject(AppStore);
  readonly P = P;

  readonly editing = signal<ApiAdminRole | null>(null);
  readonly creating = signal(false);
  readonly deleting = signal<ApiAdminRole | null>(null);
  readonly hojaDeFiltros = signal(false);

  readonly opcionesDeOrganizacion = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.roles.filter.all') },
    ...this.store.organizations().map((org) => ({ value: org.id, label: org.name })),
  ]);

  readonly resumen = computed(() => this.i18n.t('admin.roles.countLabel', { count: this.store.rolesTotal() }));

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'role', label: this.i18n.t('admin.roles.column.role') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel'), facet: true },
    { key: 'members', label: this.i18n.t('admin.roles.column.members') },
    { key: 'permissions', label: this.i18n.t('admin.roles.column.permissions'), sortKey: 'permissionCount' },
    { key: 'active', label: this.i18n.t('admin.roles.column.active'), facet: true },
    { key: 'actions', label: this.i18n.t('admin.common.actions'), sortable: false, hideable: false },
  ]);

  readonly rows = computed(() =>
    this.store.roles().map((role) => ({
      id: role.id,
      role: `${role.name} ${role.description ?? ''}`,
      organization: role.organizationName ?? '—',
      members: this.memberCount(role.id),
      permissions: this.resourcesOf(role).join(' '),
      permissionCount: role.permissions.length,
      active: this.store.isRoleActive(role)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.roles.inactiveBadge'),
      raw: role,
    })),
  );

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.store.roles().map((role) => ({
      id: role.id,
      titulo: role.name,
      subtitulo:
        [role.organizationName, role.description].filter(Boolean).join(' · ') ||
        this.i18n.t('admin.roles.noDescription'),
      icono: 'shield',
      chip: this.store.isRoleActive(role)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.roles.inactiveBadge'),
      tono: this.store.isRoleActive(role) ? 'exito' : 'neutro',
    })),
  );

  filtrarPorOrganizacion(organizationId: string): void {
    void this.store.cargarRoles(1, organizationId);
  }

  editarPorId(id: string): void {
    const role = this.store.roles().find((candidate) => candidate.id === id);
    if (role) this.editing.set(role);
  }

  resourcesOf(role: ApiAdminRole): readonly string[] {
    return [...new Set((role.permissions ?? []).map((code) => code.split('.')[0]))].sort();
  }

  memberCount(roleId: string): number {
    return this.store.users().filter((user) => user.memberships?.some((m) => m.roles.some((r) => r.id === roleId)))
      .length;
  }

  closeSheet(): void {
    this.editing.set(null);
    this.creating.set(false);
  }

  pedirBorrado(role: ApiAdminRole): void {
    const enUso = this.memberCount(role.id);
    if (enUso > 0) {
      this.app.toast.set(this.i18n.t('admin.roles.inUse', { count: enUso }));
      return;
    }
    this.deleting.set(role);
  }

  async confirmDelete(): Promise<void> {
    const role = this.deleting();
    this.deleting.set(null);
    if (!role) return;
    if (this.memberCount(role.id) > 0) return;
    try {
      await this.comandos.eliminarRol(role);
      this.app.toast.set(this.i18n.t('admin.toast.deleteRoleSucceeded', { name: role.name }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.deleteRoleFailedReason', { reason })
          : this.i18n.t('admin.toast.deleteRoleFailed'),
      );
    }
  }
}
