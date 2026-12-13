import { DateFieldComponent } from '@ui/date-field';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ApiAuditEvent, ApiAuditFilter } from '@core/api';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { PagerComponent } from '@ui/pager';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { agruparPorDia } from '@pages/admin/componentes/panel/agrupar-por-dia';
import { AUDIT_ACTIONS, AUDIT_ENTITIES, endOfDayIso, prettyJson, startOfDayIso } from './audit-catalog';
import { AdminAuditStore } from '@pages/admin/stores/admin-audit.store';

@Component({
  selector: 'app-admin-audit-tab',
  imports: [
    AdminBarraMovilComponent,
    AdminGridComponent,
    AdminListaMovilComponent,
    HojaComponent,
    PagerComponent,
    DataTableComponent,
    FinTableCellDirective,
    DateFieldComponent,
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmLabel,
    IconComponent,
    SheetPanelComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './audit-tab.html',
})
export class AuditTabComponent {
  readonly store = inject(AdminStore);
  readonly auditoria = inject(AdminAuditStore);
  readonly labels = inject(AdminLabels);
  readonly i18n = inject(I18nService);

  readonly action = signal(this.auditoria.filter().action ?? '');
  readonly entityType = signal(this.auditoria.filter().entityType ?? '');
  readonly actor = signal(this.auditoria.filter().actorUserId ?? '');
  readonly affected = signal(this.auditoria.filter().userId ?? '');
  readonly traceId = signal(this.auditoria.filter().traceId ?? '');
  readonly from = signal('');
  readonly to = signal('');
  readonly selected = signal<ApiAuditEvent | null>(null);

  readonly hojaDeFiltros = signal(false);

  readonly activeFilters = computed(
    () =>
      [this.action(), this.entityType(), this.actor(), this.affected(), this.from(), this.to()].filter(Boolean).length,
  );

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    agruparPorDia(this.auditoria.events(), new Date()).flatMap((grupo) =>
      grupo.elementos.map((event) => ({
        id: event.id,
        titulo: this.labels.auditAction(event.action),
        subtitulo: `${this.actorName(event)} · ${this.labels.time(event.createdAt)}`,
        icono: 'list' as const,
        chip: this.labels.auditEntity(event.entityType),
        tono: 'neutro' as const,
        grupo: this.labels.dayHeading(grupo.relativo, grupo.fechaIso),
      })),
    ),
  );

  abrirEvento(id: string): void {
    this.selected.set(this.auditoria.events().find((event) => event.id === id) ?? null);
  }

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'date', label: this.i18n.t('admin.audit.column.date') },
    { key: 'actor', label: this.i18n.t('admin.audit.column.actor') },
    { key: 'affected', label: this.i18n.t('admin.audit.column.affected') },
    { key: 'action', label: this.i18n.t('admin.audit.column.action') },
    { key: 'entity', label: this.i18n.t('admin.audit.column.entity') },
    { key: 'trace', label: this.i18n.t('admin.common.traceId'), sortable: false },
  ]);

  readonly rows = computed(() =>
    this.auditoria.events().map((event) => ({
      id: event.id,
      date: this.labels.dateTime(event.createdAt),
      actor: this.actorName(event),
      affected: event.userId ? this.store.userName(event.userId) : '—',
      action: this.labels.auditAction(event.action),
      entity: this.labels.auditEntity(event.entityType),
      trace: event.traceId,
      raw: event,
    })),
  );

  readonly actionOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.audit.action.all') },
    ...AUDIT_ACTIONS.map((value) => ({ value, label: this.labels.auditAction(value), description: value })),
  ]);
  readonly entityOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.audit.entity.all') },
    ...AUDIT_ENTITIES.map((value) => ({ value, label: this.labels.auditEntity(value) })),
  ]);
  readonly actorOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.audit.actor.all') },
    ...this.store.users().map((user) => ({ value: user.id, label: user.displayName, description: user.email })),
  ]);
  readonly affectedOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.audit.affected.all') },
    ...this.store.users().map((user) => ({ value: user.id, label: user.displayName, description: user.email })),
  ]);
  readonly hasFilters = computed(
    () => !!(this.action() || this.entityType() || this.actor() || this.affected() || this.from() || this.to()),
  );

  update(field: 'action' | 'entityType' | 'actor' | 'affected' | 'from' | 'to', value: string): void {
    this[field].set(value);
    void this.auditoria.cargar(1, this.filter());
  }

  clear(): void {
    this.action.set('');
    this.entityType.set('');
    this.actor.set('');
    this.affected.set('');
    this.traceId.set('');
    this.from.set('');
    this.to.set('');
    void this.auditoria.cargar(1, {});
  }

  filterByTrace(trace: string): void {
    this.traceId.set(trace);
    void this.auditoria.cargar(1, this.filter());
  }

  actorName(event: ApiAuditEvent): string {
    return event.actorUserId ? this.store.userName(event.actorUserId) : this.i18n.t('admin.audit.systemActor');
  }

  entityDetail(event: ApiAuditEvent): string {
    const id = event.entityId;
    if (!id) return '—';
    const type = event.entityType.toLowerCase();
    if (type === 'user') return this.store.userName(id);
    if (type === 'organization') return this.store.organizations().find((org) => org.id === id)?.name ?? id;
    return id;
  }

  changes(event: ApiAuditEvent): string {
    return prettyJson(event.changesJson);
  }

  private filter(): ApiAuditFilter {
    return {
      action: this.action() || undefined,
      entityType: this.entityType() || undefined,
      actorUserId: this.actor() || undefined,
      userId: this.affected() || undefined,
      traceId: this.traceId() || undefined,
      from: startOfDayIso(this.from()),
      to: endOfDayIso(this.to()),
    };
  }
}
