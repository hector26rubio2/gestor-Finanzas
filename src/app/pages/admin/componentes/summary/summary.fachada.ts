import { Injectable, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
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
}

@Injectable()
export class SummaryFachada {
  private readonly store = inject(AdminStore);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly permisos = inject(AdminPermissionsStore);
  private readonly errores = inject(AdminErrorsStore);
  private readonly auditoria = inject(AdminAuditStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);

  readonly kpis = computed<readonly SummaryKpi[]>(() => {
    const users = this.store.users();
    const organizations = this.store.organizations();
    const flags = this.banderas.platformFlags();
    const open = this.errores.items().filter((error) => error.status !== 'resolved');
    return [
      {
        label: this.i18n.t('admin.summary.activeUsers.label'),
        value: users.filter((user) => user.isActive).length,
        detail: this.i18n.t('admin.summary.activeUsers.detail', { total: users.length }),
        icon: 'people',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.organizationsKpi.label'),
        value: organizations.filter((org) => org.isActive).length,
        detail: this.i18n.t('admin.summary.activeUsers.detail', { total: organizations.length }),
        icon: 'organization',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.roles.label'),
        value: this.store.rolesTotal(),
        detail: this.i18n.t('admin.summary.roles.detail', { count: this.permisos.catalog().length }),
        icon: 'shield',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.flags.label'),
        value: flags.filter((flag) => flag.isEnabled).length,
        detail: this.i18n.t('admin.summary.flags.detail', { total: flags.length }),
        icon: 'flag',
        warn: false,
      },
      {
        label: this.i18n.t('admin.summary.errors.label'),
        value: open.length,
        detail: this.i18n.t('admin.summary.errors.detail', {
          count: open.reduce((total, error) => total + error.occurrences, 0),
        }),
        icon: 'notifications',
        warn: open.length > 0,
      },
    ];
  });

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
      status: user.isActive ? this.i18n.t('admin.users.state.active') : this.i18n.t('admin.users.state.inactive'),
      lastAccess: user.lastSeenAt ? this.labels.dateTime(user.lastSeenAt) : this.i18n.t('admin.users.noAccess'),
      raw: user,
    })),
  );

  readonly organizationColumns = computed<TableColumn[]>(() => [
    { key: 'organization', label: this.i18n.t('admin.organizations.column.organization') },
    { key: 'members', label: this.i18n.t('admin.organizations.column.members') },
    { key: 'roles', label: this.i18n.t('admin.organizations.column.roles'), essential: false },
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
    this.store.tab.set(tab);
  }
}
