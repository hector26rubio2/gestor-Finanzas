import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiClientError, FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { TableColumn } from '@ui/data-table';
import { UiOption } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminErrorsStore } from '@pages/admin/stores/admin-errors.store';

@Injectable()
export class ErrorsFachada {
  private readonly store = inject(AdminStore);
  private readonly errores = inject(AdminErrorsStore);
  private readonly api = inject(FinanceApiClient);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly P = P;

  readonly items = this.errores.items;
  readonly total = this.errores.total;
  readonly page = this.errores.page;
  readonly size = this.errores.size;
  readonly estado = this.errores.status;
  readonly grouped = this.errores.grouped;
  readonly cargando = computed(() => this.store.loading() || this.errores.cargando());

  readonly selected = signal<ApiClientError | null>(null);
  readonly zoomed = signal(false);
  readonly hojaDeFiltros = signal(false);
  readonly creatingIssue = signal(false);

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

  readonly ambitoOrganizacion = this.caps.deOrganizacion;

  permite(permiso: string): boolean {
    return this.caps.allows(permiso);
  }

  urlDeCaptura(id: string): string {
    return this.api.screenshotUrl(id);
  }

  abrirError(id: string): void {
    this.selected.set(this.errores.items().find((error) => error.id === id) ?? null);
  }

  filtrarPorEstado(status: string): void {
    void this.errores.cargar(1, status);
  }

  alternarAgrupacion(): void {
    this.selected.set(null);
    void this.errores.fijarAgrupacion(!this.grouped());
  }

  cargarPagina(page: number): void {
    void this.errores.cargar(page);
  }

  fijarTamano(size: number): void {
    this.errores.size.set(size);
  }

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
      if (this.grouped() && error.occurrences > 1) this.selected.set(null);
    } catch {
      this.app.toast.set(this.i18n.t('admin.toast.errorStatusFailed'));
    }
  }

  puedeVerTraza(error: ApiClientError): boolean {
    return (
      Boolean(error.traceId?.trim() && error.organizationId?.trim()) && this.permite(P.administracion.auditoria.listar)
    );
  }

  verAccion(error: ApiClientError): void {
    if (!this.puedeVerTraza(error)) return;
    this.selected.set(null);
    this.store.verAccion(error.traceId!.trim(), error.organizationId!.trim());
  }

  trasEliminarError(id: string): void {
    if (this.selected()?.id === id) this.selected.set(null);
    if (this.errores.items().some((error) => error.id === id)) {
      this.errores.items.update((items) => items.filter((error) => error.id !== id));
      this.errores.total.update((total) => Math.max(0, total - 1));
    }
    void this.errores.cargar(1);
  }
}
