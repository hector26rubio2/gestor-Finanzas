import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { ApiClientError, FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES, AppStore } from '@core/state';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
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
  templateUrl: './errors-tab.html',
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
