import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiAuditEvent, ApiAuditFilter } from '@core/api';
import { I18nService } from '@core/i18n';
import { UiOption } from '@ui/select';
import { TableColumn } from '@ui/data-table';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminAuditStore } from '@pages/admin/stores/admin-audit.store';
import { FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { agruparPorDia } from '@pages/admin/componentes/panel/agrupar-por-dia';
import { AUDIT_ACTIONS, AUDIT_ENTITIES, endOfDayIso, prettyJson, startOfDayIso } from './audit-catalog';

export type CampoDeFiltroDeAuditoria = 'action' | 'entityType' | 'actor' | 'affected' | 'from' | 'to';

@Injectable()
export class AuditFachada {
  private readonly store = inject(AdminStore);
  private readonly auditoria = inject(AdminAuditStore);
  readonly labels = inject(AdminLabels);
  readonly i18n = inject(I18nService);

  readonly events = this.auditoria.events;
  readonly total = this.auditoria.total;
  readonly page = this.auditoria.page;
  readonly size = this.auditoria.size;
  readonly traza = this.auditoria.traza;

  nombreOrganizacion(id: string): string {
    return this.store.organizations().find((org) => org.id === id)?.name ?? id;
  }

  abrirTraza(event: ApiAuditEvent, enLinea = false): void {
    if (!event.organizationId || !event.traceId?.trim()) return;
    if (enLinea) this.selected.set(event);
    void this.auditoria.abrirTraza(event.traceId, event.organizationId);
  }

  cerrarTraza(): void {
    this.auditoria.cerrarTraza();
  }

  reintentarTraza(): void {
    const t = this.traza();
    if (t) void this.auditoria.abrirTraza(t.id, t.org);
  }
  readonly cargando = computed(() => this.store.loading() || this.auditoria.cargando());

  readonly action = signal(this.auditoria.filter().action ?? '');
  readonly entityType = signal(this.auditoria.filter().entityType ?? '');
  readonly actor = signal(this.auditoria.filter().actorUserId ?? '');
  readonly affected = signal(this.auditoria.filter().userId ?? '');
  readonly traceId = signal(this.auditoria.filter().traceId ?? '');
  readonly from = signal('');
  readonly to = signal('');
  readonly selected = signal<ApiAuditEvent | null>(null);
  readonly seleccionEnLinea = computed(() => this.events().find((event) => event.id === this.selected()?.id) ?? null);
  readonly hojaDeFiltros = signal(false);

  readonly activeFilters = computed(
    () =>
      [this.action(), this.entityType(), this.actor(), this.affected(), this.from(), this.to(), this.traceId()].filter(
        Boolean,
      ).length,
  );

  readonly hasFilters = computed(
    () =>
      !!(
        this.action() ||
        this.entityType() ||
        this.actor() ||
        this.affected() ||
        this.from() ||
        this.to() ||
        this.traceId()
      ),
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

  abrirEvento(id: string): void {
    this.selected.set(this.auditoria.events().find((event) => event.id === id) ?? null);
  }

  cargarPagina(page: number): void {
    void this.auditoria.cargar(page);
  }

  fijarTamano(size: number): void {
    this.auditoria.size.set(size);
  }

  update(field: CampoDeFiltroDeAuditoria, value: string): void {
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

  userName(id: string): string {
    return this.store.userName(id);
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

  seleccionarEnTabla(event: ApiAuditEvent, enLinea: boolean): void {
    const traza = enLinea ? this.traza() : null;
    if (traza && (traza.id !== event.traceId || traza.org !== event.organizationId)) this.cerrarTraza();
    this.selected.set(event);
  }

  cerrarDetalle(): void {
    this.selected.set(null);
    this.cerrarTraza();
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
