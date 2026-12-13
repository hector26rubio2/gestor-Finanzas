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
import { AdminBarraMovilComponent } from '@pages/admin/panel/admin-barra-movil';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/panel/admin-lista-movil';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminGridComponent } from '@pages/admin/panel/admin-grid';
import { agruparPorDia } from '@pages/admin/panel/agrupar-por-dia';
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
  template: `
    <section
      class="rounded-card border border-border bg-card max-[599.98px]:rounded-none max-[599.98px]:border-0 max-[599.98px]:bg-transparent"
    >
      <header class="flex flex-col gap-3 p-4 max-[599.98px]:px-1 max-[599.98px]:pt-1">
        <div>
          <h2 class="text-base font-semibold compacto:sr-only">{{ i18n.t('admin.audit.title') }}</h2>
          <p class="text-sm text-muted-foreground max-[599.98px]:line-clamp-2">{{ i18n.t('admin.audit.subtitle') }}</p>
        </div>
        <div
          data-tour="admin-auditoria-filtros"
          class="grid gap-3 max-[599.98px]:hidden sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-6"
        >
          <fin-select
            [ngModel]="action()"
            (ngModelChange)="update('action', $event)"
            [options]="actionOptions()"
            [ariaLabel]="i18n.t('admin.audit.actionFilterAriaLabel')"
          />
          <fin-select
            [ngModel]="entityType()"
            (ngModelChange)="update('entityType', $event)"
            [options]="entityOptions()"
            [ariaLabel]="i18n.t('admin.audit.entityFilterAriaLabel')"
          />
          <fin-select
            [ngModel]="actor()"
            (ngModelChange)="update('actor', $event)"
            [options]="actorOptions()"
            [ariaLabel]="i18n.t('admin.audit.actorFilterAriaLabel')"
          />
          <fin-select
            [ngModel]="affected()"
            (ngModelChange)="update('affected', $event)"
            [options]="affectedOptions()"
            [ariaLabel]="i18n.t('admin.audit.affectedFilterAriaLabel')"
          />
          <label hlmLabel class="flex items-start flex-col gap-1">
            <span class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.from') }}</span>
            <fin-date-field [ngModel]="from()" (ngModelChange)="update('from', $event)" />
          </label>
          <label hlmLabel class="flex items-start flex-col gap-1">
            <span class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.to') }}</span>
            <fin-date-field [ngModel]="to()" (ngModelChange)="update('to', $event)" />
          </label>
        </div>
        <app-admin-barra-movil [activos]="activeFilters()" (abrirFiltros)="hojaDeFiltros.set(true)" />
        <fin-hoja [(abierta)]="hojaDeFiltros" [titulo]="i18n.t('admin.filters.sheetTitle')">
          <div class="grid gap-3">
            <fin-select
              [ngModel]="action()"
              (ngModelChange)="update('action', $event)"
              [options]="actionOptions()"
              [ariaLabel]="i18n.t('admin.audit.actionFilterAriaLabel')"
            />
            <fin-select
              [ngModel]="entityType()"
              (ngModelChange)="update('entityType', $event)"
              [options]="entityOptions()"
              [ariaLabel]="i18n.t('admin.audit.entityFilterAriaLabel')"
            />
            <fin-select
              [ngModel]="actor()"
              (ngModelChange)="update('actor', $event)"
              [options]="actorOptions()"
              [ariaLabel]="i18n.t('admin.audit.actorFilterAriaLabel')"
            />
            <fin-select
              [ngModel]="affected()"
              (ngModelChange)="update('affected', $event)"
              [options]="affectedOptions()"
              [ariaLabel]="i18n.t('admin.audit.affectedFilterAriaLabel')"
            />
            <div class="grid grid-cols-2 gap-3">
              <label hlmLabel class="flex flex-col items-start gap-1">
                <span class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.from') }}</span>
                <fin-date-field [ngModel]="from()" (ngModelChange)="update('from', $event)" />
              </label>
              <label hlmLabel class="flex flex-col items-start gap-1">
                <span class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.to') }}</span>
                <fin-date-field [ngModel]="to()" (ngModelChange)="update('to', $event)" />
              </label>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="clear()">
                {{ i18n.t('admin.audit.clearFilters') }}
              </button>
              <button hlmBtn type="button" class="min-h-11" (click)="hojaDeFiltros.set(false)">
                {{ i18n.t('admin.filters.done') }}
              </button>
            </div>
          </div>
        </fin-hoja>
        @if (traceId(); as trace) {
          <div
            class="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-accent px-3 py-2 text-sm"
          >
            <fin-icon name="filter" />
            <span>{{ i18n.t('admin.audit.trace.filtering', { trace: trace.slice(0, 12) }) }}</span>
            <button hlmBtn variant="ghost" size="sm" class="ms-auto" (click)="filterByTrace('')">
              <fin-icon name="close" /> {{ i18n.t('admin.audit.trace.remove') }}
            </button>
            <p class="basis-full text-xs text-muted-foreground">
              {{
                i18n.t('admin.audit.trace.summary', {
                  events: auditoria.total(),
                  errors: auditoria.erroresDeLaAccion().length,
                })
              }}
            </p>
            @if (auditoria.erroresDeLaAccion().length) {
              <ul class="grid basis-full gap-1.5">
                @for (error of auditoria.erroresDeLaAccion(); track error.id) {
                  <li
                    class="flex items-start gap-2 rounded-md border border-destructive/30 bg-background px-2.5 py-1.5"
                  >
                    <span hlmBadge variant="destructive" class="flex-none">{{ error.source }}</span>
                    <span class="line-clamp-2 min-w-0 flex-1 text-xs [overflow-wrap:anywhere]">{{
                      error.title || error.message
                    }}</span>
                    <small class="flex-none text-xs text-muted-foreground">{{
                      labels.dateTimeLong(error.lastSeenAt)
                    }}</small>
                  </li>
                }
              </ul>
            }
          </div>
        }
        @if (hasFilters()) {
          <div>
            <button hlmBtn variant="ghost" size="sm" class="max-[599.98px]:min-h-11" (click)="clear()">
              <fin-icon name="close" /> {{ i18n.t('admin.audit.clearFilters') }}
            </button>
          </div>
        }
      </header>
      <app-admin-lista-movil
        [filas]="filasMovil()"
        [cargando]="store.loading() || auditoria.cargando()"
        [etiqueta]="i18n.t('admin.audit.title')"
        (elegida)="abrirEvento($event)"
      />
      @if (auditoria.total() > auditoria.size()) {
        <fin-pager
          [compactoEnMovil]="true"
          class="border-t border-border px-1 py-3 min-[1280px]:hidden"
          [page]="auditoria.page()"
          [size]="auditoria.size()"
          [total]="auditoria.total()"
          [summary]="i18n.t('admin.audit.title') + ': ' + auditoria.total()"
          (pageChange)="auditoria.cargar($event)"
        />
      }
      <app-admin-grid
        [cargando]="store.loading() || auditoria.cargando()"
        [hayDatos]="auditoria.events().length > 0"
        [columnas]="5"
        class="[height:max(22rem,calc(100dvh-26rem))]! max-[1279.98px]:hidden"
      >
        <fin-table
          data-tour="admin-auditoria"
          [columns]="columns()"
          [rows]="rows()"
          [totalRows]="auditoria.total()"
          [remotePage]="auditoria.page()"
          [pageSize]="auditoria.size()"
          [tableLabel]="i18n.t('admin.audit.title')"
          (rowSelected)="selected.set($event['raw'])"
          (pageSizeChange)="auditoria.size.set($event)"
          (pageChange)="auditoria.cargar($event)"
        >
          <ng-template finCell="action" let-row>
            <b class="text-sm">{{ row.action }}</b>
            <small class="block text-xs text-muted-foreground">{{ row.raw.action }}</small>
          </ng-template>
          <ng-template finCell="entity" let-row>
            {{ row.entity }}
            <small class="block text-xs text-muted-foreground">{{ entityDetail(row.raw) }}</small>
          </ng-template>
          <ng-template finCell="trace" let-row>
            <button
              hlmBtn
              variant="outline"
              size="xs"
              type="button"
              class="font-mono"
              [attr.title]="i18n.t('admin.audit.trace.filterBy')"
              [attr.aria-label]="i18n.t('admin.audit.trace.filterBy') + ': ' + row.raw.traceId.slice(0, 12)"
              (click)="$event.stopPropagation(); filterByTrace(row.raw.traceId)"
            >
              <fin-icon name="filter" /> {{ row.raw.traceId.slice(0, 12) }}
            </button>
          </ng-template>
        </fin-table>
      </app-admin-grid>
    </section>

    <fin-sheet-panel
      [wide]="true"
      [open]="!!selected()"
      [title]="selected() ? labels.auditAction(selected()!.action) : ''"
      [subtitle]="labels.dateTimeLong(selected()?.createdAt)"
      (closed)="selected.set(null)"
    >
      @if (selected(); as event) {
        <dl
          data-slot="detalle"
          class="grid w-full grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 text-sm"
        >
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.column.actor') }}</dt>
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ actorName(event) }}</dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.affected') }}</dt>
          <dd class="min-w-0 [overflow-wrap:anywhere]">{{ event.userId ? store.userName(event.userId) : '—' }}</dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.column.action') }}</dt>
          <dd class="min-w-0 [overflow-wrap:anywhere]">
            {{ labels.auditAction(event.action) }}
            <small class="block font-mono text-xs text-muted-foreground">{{ event.action }}</small>
          </dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.audit.column.entity') }}</dt>
          <dd class="min-w-0 [overflow-wrap:anywhere]">
            {{ labels.auditEntity(event.entityType) }} / {{ entityDetail(event) }}
          </dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.common.traceId') }}</dt>
          <dd class="flex min-w-0 flex-col items-start gap-2">
            <code class="font-mono text-xs [overflow-wrap:anywhere]">{{ event.traceId }}</code>
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11"
              (click)="filterByTrace(event.traceId); selected.set(null)"
            >
              <fin-icon name="filter" /> {{ i18n.t('admin.audit.trace.filterBy') }}
            </button>
          </dd>
        </dl>
        <section data-slot="seccion" class="flex min-w-0 flex-col gap-2 border-t border-border pt-4">
          <h3 class="text-sm font-semibold">{{ i18n.t('admin.audit.drawer.changesTitle') }}</h3>
          <pre data-slot="payload" class="max-w-full overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs">{{
            changes(event) || i18n.t('admin.audit.drawer.noChanges')
          }}</pre>
        </section>
      }
    </fin-sheet-panel>
  `,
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
