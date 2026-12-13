import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { ApiClientError, FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES, AppStore } from '@core/state';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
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
import { AdminErrorsStore } from '@pages/admin/stores/admin-errors.store';

@Component({
  selector: 'app-admin-errors-tab',
  imports: [
    FormsModule,
    HlmBadge,
    HlmButton,
    AdminBarraMovilComponent,
    AdminGridComponent,
    AdminListaMovilComponent,
    HojaComponent,
    PagerComponent,
    DataTableComponent,
    FinTableCellDirective,
    HlmDialogImports,
    IconComponent,
    SheetPanelComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <section
      class="rounded-card border border-border bg-card max-[599.98px]:rounded-none max-[599.98px]:border-0 max-[599.98px]:bg-transparent"
    >
      <header class="flex flex-wrap items-end justify-between gap-3 p-4 max-[599.98px]:px-1 max-[599.98px]:pt-1">
        <div>
          <h2 class="text-base font-semibold">{{ i18n.t('admin.errors.title') }}</h2>
          <p class="text-sm text-muted-foreground max-[599.98px]:line-clamp-2">{{ i18n.t('admin.errors.subtitle') }}</p>
        </div>
        <fin-select
          data-tour="admin-errores-estado"
          class="w-52 max-[599.98px]:hidden"
          [ngModel]="errores.status()"
          (ngModelChange)="errores.cargar(1, $event)"
          [options]="statusOptions()"
          [ariaLabel]="i18n.t('admin.errors.statusFilterAriaLabel')"
        />
        <app-admin-barra-movil
          class="basis-full"
          [activos]="errores.status() ? 1 : 0"
          (abrirFiltros)="hojaDeFiltros.set(true)"
        />
        <fin-hoja [(abierta)]="hojaDeFiltros" [titulo]="i18n.t('admin.filters.sheetTitle')">
          <div class="grid gap-3">
            <fin-select
              [ngModel]="errores.status()"
              (ngModelChange)="errores.cargar(1, $event)"
              [options]="statusOptions()"
              [ariaLabel]="i18n.t('admin.errors.statusFilterAriaLabel')"
            />
            <button hlmBtn type="button" class="min-h-11" (click)="hojaDeFiltros.set(false)">
              {{ i18n.t('admin.filters.done') }}
            </button>
          </div>
        </fin-hoja>
      </header>
      <app-admin-lista-movil
        [filas]="filasMovil()"
        [cargando]="store.loading() || errores.cargando()"
        [etiqueta]="i18n.t('admin.errors.title')"
        (elegida)="abrirError($event)"
      />
      @if (errores.total() > errores.size()) {
        <fin-pager
          [compactoEnMovil]="true"
          class="border-t border-border px-1 py-3 min-[1280px]:hidden"
          [page]="errores.page()"
          [size]="errores.size()"
          [total]="errores.total()"
          [summary]="i18n.t('admin.errors.title') + ': ' + errores.total()"
          (pageChange)="errores.cargar($event)"
        />
      }
      <app-admin-grid
        class="max-[1279.98px]:hidden"
        [cargando]="store.loading() || errores.cargando()"
        [hayDatos]="errores.items().length > 0"
        [columnas]="5"
      >
        <fin-table
          data-tour="admin-errores"
          [columns]="columns()"
          [rows]="rows()"
          [totalRows]="errores.total()"
          [remotePage]="errores.page()"
          [pageSize]="errores.size()"
          [tableLabel]="i18n.t('admin.errors.title')"
          (rowSelected)="selected.set($event['raw'])"
          (pageSizeChange)="errores.size.set($event)"
          (pageChange)="errores.cargar($event)"
        >
          <ng-template finCell="source" let-row>
            <span hlmBadge variant="outline">{{ row.raw.source }}</span>
          </ng-template>
          <ng-template finCell="message" let-row>
            <span class="flex min-w-0 flex-col gap-0.5">
              <b
                class="line-clamp-2 text-sm [overflow-wrap:anywhere]"
                [attr.title]="row.raw.title || row.raw.message"
                >{{ row.raw.title || row.raw.message }}</b
              >
              <small class="truncate text-xs text-muted-foreground">
                {{ row.raw.version }} ·
                {{ i18n.t('admin.errors.affectedUsersLabel', { count: row.raw.affectedUsers }) }}
              </small>
            </span>
          </ng-template>
          <ng-template finCell="status" let-row>
            <span hlmBadge [variant]="row.raw.status === 'resolved' ? 'secondary' : 'destructive'">{{
              row.status
            }}</span>
          </ng-template>
        </fin-table>
      </app-admin-grid>
    </section>

    <fin-sheet-panel
      [wide]="true"
      [open]="!!selectedError()"
      [title]="i18n.t('admin.errors.drawer.title')"
      [subtitle]="selectedError()?.fingerprint ?? ''"
      (closed)="selected.set(null)"
    >
      @if (selectedError(); as error) {
        <div class="flex min-w-0 flex-col gap-1">
          <b class="text-sm [overflow-wrap:anywhere]">{{ error.title || error.message }}</b>
          <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]"
            >{{ error.source }} · {{ error.version }}</small
          >
        </div>
        @if (error.title) {
          <pre
            data-slot="payload"
            class="max-w-full overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs whitespace-pre-wrap [overflow-wrap:anywhere]"
            >{{ error.message }}</pre>
        }
        @if (error.stepsToReproduce) {
          <section data-slot="seccion" class="flex min-w-0 flex-col gap-1">
            <h3 class="text-sm font-semibold">{{ i18n.t('admin.errors.drawer.steps') }}</h3>
            <p class="text-sm [overflow-wrap:anywhere]">{{ error.stepsToReproduce }}</p>
          </section>
        }
        @if (error.hasScreenshot) {
          <button
            type="button"
            class="group relative w-fit overflow-hidden rounded-lg border border-border bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            [attr.aria-label]="i18n.t('admin.errors.drawer.screenshotExpand')"
            (click)="zoomed.set(true)"
          >
            <img
              class="h-32 w-auto max-w-[16rem] object-cover object-top"
              [src]="api.screenshotUrl(error.id)"
              [alt]="i18n.t('admin.errors.drawer.screenshotAlt')"
            />
            <span
              class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-background/80 py-1 text-xs opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <fin-icon name="search" class="[--icon-size:13px]" /> {{ i18n.t('admin.errors.drawer.screenshotExpand') }}
            </span>
          </button>
          <hlm-dialog [state]="zoomed() ? 'open' : 'closed'" (stateChanged)="onZoomState($event)">
            <hlm-dialog-content
              *hlmDialogPortal="let ctx"
              class="w-[min(96vw,1200px)] max-w-none gap-2 p-3 sm:max-w-none"
            >
              <h2 hlmDialogTitle class="sr-only">{{ i18n.t('admin.errors.drawer.screenshotAlt') }}</h2>
              <img
                class="max-h-[80dvh] w-full rounded-md object-contain"
                [src]="api.screenshotUrl(error.id)"
                [alt]="i18n.t('admin.errors.drawer.screenshotAlt')"
              />
            </hlm-dialog-content>
          </hlm-dialog>
        }
        <dl
          data-slot="detalle"
          class="grid w-full grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 text-sm"
        >
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.errors.drawer.occurrences') }}</dt>
          <dd>{{ error.occurrences }}</dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.errors.drawer.affectedUsers') }}</dt>
          <dd>{{ error.affectedUsers }}</dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.errors.drawer.lastSeen') }}</dt>
          <dd class="min-w-0">{{ labels.dateTimeLong(error.lastSeenAt) }}</dd>
          <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.common.traceId') }}</dt>
          <dd class="min-w-0">
            <code class="font-mono text-xs [overflow-wrap:anywhere]">{{
              error.traceId || i18n.t('admin.errors.drawer.traceIdMissing')
            }}</code>
          </dd>
        </dl>
        @if (error.traceId && caps.allows(P.administracion.auditoria.listar)) {
          <button hlmBtn variant="outline" type="button" class="min-h-11 self-start" (click)="verAccion(error.traceId)">
            <fin-icon name="filter" /> {{ i18n.t('admin.errors.drawer.viewAction') }}
          </button>
        }
        @if (error.githubIssueUrl) {
          <a hlmBtn class="min-h-11 self-start" [href]="error.githubIssueUrl" target="_blank" rel="noopener">
            {{ i18n.t('admin.errors.drawer.githubLink') }} ↗
          </a>
        } @else if (error.title && caps.allows(P.administracion.errores.editar)) {
          <button
            hlmBtn
            variant="outline"
            type="button"
            class="min-h-11 self-start"
            [disabled]="creatingIssue()"
            (click)="createIssue(error)"
          >
            <fin-icon name="flag" /> {{ i18n.t('admin.errors.createIssue') }}
          </button>
        }
        <label class="flex flex-col gap-1.5 text-sm font-medium">
          {{ i18n.t('admin.errors.drawer.statusLabel') }}
          <fin-select
            [ngModel]="error.status"
            [disabled]="!caps.allows(P.administracion.errores.editar)"
            [options]="stateOptions()"
            [ariaLabel]="i18n.t('admin.errors.drawer.statusAriaLabel')"
            (ngModelChange)="setStatus(error, $event)"
          />
        </label>
        <p class="text-xs text-muted-foreground">{{ i18n.t('admin.errors.drawer.privacyNote') }}</p>
      }
    </fin-sheet-panel>
  `,
})
export class ErrorsTabComponent {
  readonly store = inject(AdminStore);
  readonly errores = inject(AdminErrorsStore);
  readonly api = inject(FinanceApiClient);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly caps = inject(CAPABILITIES);
  private readonly app = inject(AppStore);
  readonly P = P;

  readonly selected = signal<ApiClientError | null>(null);
  readonly zoomed = signal(false);

  readonly hojaDeFiltros = signal(false);

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.errores.items().map((error) => ({
      id: error.id,
      titulo: error.title || error.message,
      subtitulo: `${error.source} · ${error.version} · ${this.labels.dateTime(error.lastSeenAt)}`,
      icono: 'warning',
      chip: this.labels.errorState(error.status),
      tono: error.status === 'resolved' ? 'exito' : 'peligro',
    })),
  );

  abrirError(id: string): void {
    this.selected.set(this.errores.items().find((error) => error.id === id) ?? null);
  }

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'source', label: this.i18n.t('admin.errors.column.source') },
    { key: 'message', label: this.i18n.t('admin.errors.column.message'), wrap: true },
    { key: 'occurrences', label: this.i18n.t('admin.errors.column.occurrences') },
    { key: 'status', label: this.i18n.t('admin.errors.column.status') },
    { key: 'lastSeen', label: this.i18n.t('admin.errors.drawer.lastSeen') },
  ]);

  readonly rows = computed(() =>
    this.errores.items().map((error) => ({
      id: error.id,
      source: error.source,
      message: `${error.title ?? ''} ${error.message}`,
      occurrences: `${error.occurrences}×`,
      status: this.labels.errorState(error.status),
      lastSeen: this.labels.dateTime(error.lastSeenAt),
      raw: error,
    })),
  );
  readonly creatingIssue = signal(false);
  readonly selectedError = computed(
    () => this.errores.items().find((error) => error.id === this.selected()?.id) ?? this.selected(),
  );

  readonly stateOptions = computed<readonly UiOption[]>(() => [
    { value: 'new', label: this.i18n.t('admin.errors.status.new') },
    { value: 'investigating', label: this.i18n.t('admin.errors.status.investigating') },
    { value: 'resolved', label: this.i18n.t('admin.errors.status.resolved') },
  ]);
  readonly statusOptions = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.errors.status.all') },
    ...this.stateOptions(),
  ]);

  onZoomState(state: 'open' | 'closed'): void {
    if (state === 'closed') this.zoomed.set(false);
  }

  async createIssue(error: ApiClientError): Promise<void> {
    this.creatingIssue.set(true);
    try {
      const result = await this.errores.crearIssueDeGithub(error);
      this.app.toast.set(
        result.githubStatus === 'created'
          ? this.i18n.t('admin.errors.issueCreated')
          : `${this.i18n.t('admin.errors.issueFailed')}: ${result.githubDetail ?? result.githubStatus}`,
      );
    } catch {
      this.app.toast.set(this.i18n.t('admin.errors.issueFailed'));
    } finally {
      this.creatingIssue.set(false);
    }
  }

  async setStatus(error: ApiClientError, status: ApiClientError['status']): Promise<void> {
    if (status === error.status) return;
    try {
      await this.errores.actualizar(error, status);
    } catch {
      this.app.toast.set(this.i18n.t('admin.toast.errorStatusFailed'));
    }
  }

  verAccion(traceId: string): void {
    this.selected.set(null);
    this.store.verAccion(traceId);
  }
}
