import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { ADMIN_TABS } from '@pages/admin/admin-tabs';
import { TableColumn } from '@ui/data-table';
import { IconName } from '@ui/icon';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore, type AdminTab } from '@pages/admin/admin.store';
import { AdminAuditStore } from '@pages/admin/stores/admin-audit.store';
import { AdminErrorsStore } from '@pages/admin/stores/admin-errors.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

export interface SummaryKpi {
  label: string;
  value: number;
  detail: string;
  icon: IconName;
  warn: boolean;
  section: AdminTab;
  proportion?: number;
}

@Injectable()
export class SummaryFachada {
  private readonly store = inject(AdminStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly permisos = inject(AdminPermissionsStore);
  private readonly errores = inject(AdminErrorsStore);
  private readonly auditoria = inject(AdminAuditStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);

  readonly kpis = computed<readonly SummaryKpi[]>(() => {
    const users = this.store.users();
    const organizations = this.store.organizations();
    const flags = this.caps.deOrganizacion()
      ? this.banderas
          .flags()
          .filter((flag) => flag.organizationId === this.store.organizacionActual()?.id && !flag.userId)
      : this.banderas.platformFlags();
    const usuariosActivos = users.filter((user) => user.isActive).length;
    const organizacionesActivas = organizations.filter((org) => org.isActive).length;
    const banderasActivas = flags.filter((flag) => flag.isEnabled).length;
    const errors = this.errores.items();
    const open = errors.filter((error) => error.status !== 'resolved');
    const usuariosParciales = this.store.usersTotal() > users.length;
    const organizacionesParciales = this.store.organizationsTotal() > organizations.length;
    const erroresParciales = this.errores.total() > errors.length || !!this.errores.status();
    const kpis: SummaryKpi[] = [
      {
        label: this.i18n.t('admin.summary.activeUsers.label'),
        value: usuariosActivos,
        proportion: users.length ? usuariosActivos / users.length : undefined,
        detail:
          usuariosParciales || !!this.store.userSearch() || Object.keys(this.store.filtroDeUsuarios()).length > 0
            ? this.muestra(users.length, Math.max(users.length, this.store.usersTotal()))
            : this.i18n.t('admin.summary.activeUsers.detail', { total: users.length }),
        section: 'users',
        icon: 'people',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.organizationsKpi.label'),
        value: organizacionesActivas,
        proportion: organizations.length ? organizacionesActivas / organizations.length : undefined,
        detail: organizacionesParciales
          ? this.muestra(organizations.length, this.store.organizationsTotal())
          : this.i18n.t('admin.summary.activeUsers.detail', { total: organizations.length }),
        section: 'organizations',
        icon: 'organization',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.roles.label'),
        value: this.store.rolesTotal(),
        detail: this.caps.allows(P.administracion.capacidades.listar)
          ? this.i18n.t('admin.summary.roles.detail', { count: this.permisos.catalog().length })
          : '',
        section: 'roles',
        icon: 'shield',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.flags.label'),
        value: banderasActivas,
        proportion: flags.length ? banderasActivas / flags.length : undefined,
        detail: this.i18n.t('admin.summary.flags.detail', { total: flags.length }),
        section: 'flags',
        icon: 'flag',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.errors.label'),
        value: open.length,
        detail: erroresParciales
          ? this.muestra(errors.length, Math.max(errors.length, this.errores.total()))
          : this.i18n.t('admin.summary.errors.detail', {
              count: open.reduce((total, error) => total + error.occurrences, 0),
            }),
        section: 'errors',
        icon: 'notifications',
        warn: open.length > 0,
      },
    ];
    return kpis.filter((kpi) => this.puedeVer(kpi.section));
  });

  private muestra(count: number, total: number): string {
    return this.i18n.t('admin.summary.ultra.sample', { count, total });
  }

  puedeVer(tab: AdminTab): boolean {
    const permiso = ADMIN_TABS.find((item) => item.id === tab)?.capability;
    return !!permiso && this.caps.allows(permiso);
  }

  readonly userColumns = computed<TableColumn[]>(() => [
    { key: 'user', label: this.i18n.t('admin.users.column.user') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel') },
    { key: 'roles', label: this.i18n.t('admin.users.column.roles'), essential: false },
    { key: 'status', label: this.i18n.t('admin.users.column.status') },
    { key: 'lastAccess', label: this.i18n.t('admin.users.column.lastAccess'), essential: false },
  ]);

  readonly userRows = computed(() =>
    this.store.users().map((user) => ({
      id: user.id,
      user: `${user.displayName} ${user.email}`,
      organization: this.organizationOf(user.id),
      roles: user.roles.join(', ') || this.i18n.t('admin.users.directAccess'),
      status: this.i18n.t(this.labels.userStateKey(user, this.store.targetOrganizationId(user))),
      lastAccess: user.lastSeenAt ? this.labels.dateTime(user.lastSeenAt) : this.i18n.t('admin.users.noAccess'),
      raw: user,
    })),
  );

  readonly organizationColumns = computed<TableColumn[]>(() => [
    { key: 'organization', label: this.i18n.t('admin.organizations.column.organization') },
    { key: 'members', label: this.i18n.t('admin.organizations.column.members') },
    { key: 'status', label: this.i18n.t('admin.organizations.column.active') },
  ]);

  readonly organizationRows = computed(() =>
    this.store.organizations().map((org) => ({
      id: org.id,
      organization: org.name,
      members: org.memberCount,
      roles: this.store.roleCountOf(org.id),
      status: org.isActive ? this.i18n.t('admin.users.state.active') : this.i18n.t('admin.organizations.inactiveBadge'),
      raw: org,
    })),
  );

  readonly activityColumns = computed<TableColumn[]>(() => [
    { key: 'action', label: this.i18n.t('admin.summary.column.action') },
    { key: 'entity', label: this.i18n.t('admin.summary.column.entity') },
    { key: 'date', label: this.i18n.t('admin.summary.column.date') },
    { key: 'trace', label: this.i18n.t('admin.summary.column.trace'), essential: false },
  ]);

  readonly activityRows = computed(() =>
    this.auditoria.events().map((event) => ({
      id: event.id,
      action: this.labels.auditAction(event.action),
      entity: this.labels.auditEntity(event.entityType),
      date: this.labels.dateTime(event.createdAt),
      trace: event.traceId.slice(0, 8),
    })),
  );

  organizationOf(userId: string): string {
    const user = this.store.users().find((candidate) => candidate.id === userId);
    const id = user ? this.store.targetOrganizationId(user) : undefined;
    return this.store.organizations().find((org) => org.id === id)?.name ?? '—';
  }

  irA(tab: AdminTab): void {
    if (this.puedeVer(tab)) this.store.tab.set(tab);
  }
}
