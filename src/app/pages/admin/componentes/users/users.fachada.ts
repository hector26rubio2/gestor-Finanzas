import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { TableColumn } from '@ui/data-table';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';

@Injectable()
export class UsersFachada {
  private readonly store = inject(AdminStore);
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly P = P;

  readonly cargando = this.store.loading;
  readonly users = this.store.users;
  readonly total = this.store.usersTotal;
  readonly pageSize = this.store.usersSize;
  readonly page = this.store.usersPage;

  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.usuarios.editar));

  readonly selectedId = signal<string | null>(null);

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'user', label: this.i18n.t('admin.users.column.user') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel'), facet: true },
    { key: 'status', label: this.i18n.t('admin.users.column.status'), facet: true },
    { key: 'roles', label: this.i18n.t('admin.users.column.roles'), facet: true },
    {
      key: 'capabilities',
      label: this.i18n.t('admin.users.column.capabilities'),
      essential: false,
      hidden: true,
    },
    {
      key: 'lastAccess',
      label: this.i18n.t('admin.users.column.lastAccess'),
      sortKey: 'lastAccessSort',
      essential: false,
    },
    { key: 'actions', label: this.i18n.t('admin.common.actions'), sortable: false, hideable: false },
  ]);

  readonly rows = computed(() =>
    this.store.users().map((user) => ({
      id: user.id,
      user: `${user.displayName} ${user.email}`,
      organization: this.organizationName(user),
      status: this.store.isUserActive(user)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.users.state.inactive'),
      roles: user.roles.join(', ') || this.i18n.t('admin.users.directAccess'),
      capabilities: `${user.capabilities.length} ${this.i18n.t('admin.users.assignedSuffix')}`,
      lastAccess: user.lastSeenAt ? this.labels.dateTime(user.lastSeenAt) : this.i18n.t('admin.users.noAccess'),
      lastAccessSort: user.lastSeenAt ?? '',
      raw: user,
    })),
  );

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.store.users().map((user) => ({
      id: user.id,
      titulo: user.displayName,
      subtitulo: user.email,
      avatar: user.displayName,
      chip: this.store.userHasChanges(user)
        ? this.i18n.t('admin.common.unsaved')
        : this.i18n.t(this.store.isUserActive(user) ? 'admin.users.state.active' : 'admin.users.state.inactive'),
      tono: this.store.userHasChanges(user) ? 'aviso' : this.store.isUserActive(user) ? 'exito' : 'neutro',
    })),
  );

  open(id: string): void {
    if (this.puedeEditar()) this.selectedId.set(id);
  }

  organizationName(user: ApiAdminUser): string {
    const id = this.store.targetOrganizationId(user);
    return this.store.organizations().find((org) => org.id === id)?.name ?? '—';
  }

  readonly selected = computed<ApiAdminUser | null>(
    () => this.store.users().find((user) => user.id === this.selectedId()) ?? null,
  );

  cargarPagina(page: number): void {
    void this.store.cargarUsuarios(page);
  }

  hasPendingMove(user: ApiAdminUser): boolean {
    return this.store.hasPendingMove(user);
  }

  isUserActive(user: ApiAdminUser): boolean {
    return this.store.isUserActive(user);
  }

  userHasChanges(user: ApiAdminUser): boolean {
    return this.store.userHasChanges(user);
  }
}
