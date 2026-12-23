import { Injectable, inject } from '@angular/core';
import { ApiAdminUser, ApiClientError, ApiPermissionDescriptor } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { formatDateTime, formatDateTimeLong } from '@core/utils';

const ACTION_KEYS: Readonly<Record<number, string>> = {
  1: 'view',
  2: 'list',
  3: 'create',
  4: 'edit',
  5: 'delete',
  6: 'disable',
  7: 'export',
};
const LEVEL_KEYS: Readonly<Record<number, string>> = { 1: 'basic', 2: 'advanced', 3: 'premium' };
const FEATURE_KEYS: ReadonlySet<string> = new Set([
  'dashboard',
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'import',
  'offline.sync',
  'reports',
  'notifications',
  'settings',
  'movements.cashAdvance',
  'people.history',
  'settings.categories',
  'admin.permissionCatalog',
  'security.payloadEncryption',
  'auth.password',
]);
const RESOURCE_KEYS: ReadonlySet<string> = new Set([
  'dashboard',
  'movimientos',
  'calendario',
  'cuentas',
  'personas',
  'patrimonio',
  'planificacion',
  'reportes',
  'notificaciones',
  'preferencias',
  'organizacion',
  'administracion',
  'sesion',
]);

@Injectable({ providedIn: 'root' })
export class AdminLabels {
  private readonly i18n = inject(I18nService);

  initials(name: string): string {
    return name
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }

  action(permission: ApiPermissionDescriptor): string {
    const key = ACTION_KEYS[permission.action];
    return this.i18n.t(key ? `admin.permissions.action.${key}` : 'admin.permissions.action.fallback');
  }

  level(permission: ApiPermissionDescriptor): string {
    return this.i18n.t(`admin.permissions.level.${LEVEL_KEYS[permission.level] ?? 'basic'}`);
  }

  private readonly store = inject(AppStore);

  dateTime(value: string | null | undefined): string {
    return formatDateTime(value, this.store.preferences().locale);
  }

  time(value: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(value));
  }

  dayHeading(relativo: 'today' | 'yesterday' | null, value: string): string {
    const fecha = new Intl.DateTimeFormat(this.store.preferences().locale, { day: 'numeric', month: 'long' }).format(
      new Date(value),
    );
    return relativo ? `${this.i18n.t(relativo === 'today' ? 'day.today' : 'day.yesterday')} · ${fecha}` : fecha;
  }

  dateTimeLong(value: string | null | undefined): string {
    return formatDateTimeLong(value, this.store.preferences().locale);
  }

  auditAction(action: string): string {
    const key = `admin.audit.actionName.${action}`;
    const text = this.i18n.t(key);
    return text === key ? action : text;
  }

  auditEntity(entity: string): string {
    const key = `admin.audit.entityName.${entity}`;
    const text = this.i18n.t(key);
    return text === key ? entity : text;
  }

  feature(key: string): string {
    return FEATURE_KEYS.has(key) ? this.i18n.t(`nav.${key}`) : key;
  }

  resource(name: string): string {
    if (name === 'importacion') return this.i18n.t('nav.import');
    if (name === 'graficas') return this.i18n.t('dashboard.view.charts');
    return RESOURCE_KEYS.has(name) ? this.i18n.t(`admin.resources.${name}`) : name;
  }

  userStateKey(user: ApiAdminUser, organizationId: string | undefined, active = user.isActive): string {
    if (!active) return 'admin.users.state.inactive';
    const membership = user.memberships?.find((item) => item.organizationId === organizationId);
    if (membership?.status.toLowerCase() === 'invited') return 'preferences.members.status.invited';
    if (membership && membership.status.toLowerCase() !== 'active') return 'admin.users.state.inactive';
    return 'admin.users.state.active';
  }

  errorState(status: ApiClientError['status']): string {
    return this.i18n.t(`admin.errors.state.${status}`);
  }
}
