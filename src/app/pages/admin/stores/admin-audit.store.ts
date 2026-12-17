import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdministrationApi, ApiAuditEvent, ApiAuditFilter, ApiPage } from '@core/api';
import { CAPABILITIES, AppStore } from '@core/state';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';

@Injectable()
export class AdminAuditStore {
  private readonly api = inject(AdministrationApi);
  private readonly app = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly i18n = inject(I18nService);

  readonly events = signal<readonly ApiAuditEvent[]>([]);
  readonly page = signal(1);
  readonly total = signal(0);
  readonly size = signal(25);
  readonly filter = signal<ApiAuditFilter>({});
  readonly cargando = signal(false);
  private solicitud = 0;
  readonly traza = signal<{
    id: string;
    org: string;
    estado: 'cargando' | 'completa' | 'parcial' | 'error';
    eventos: readonly Pick<ApiAuditEvent, 'id' | 'createdAt' | 'action' | 'entityType'>[];
  } | null>(null);
  private solicitudDeTraza = 0;

  cerrarTraza(): void {
    this.solicitudDeTraza++;
    this.traza.set(null);
  }

  async abrirTraza(id: string, org: string): Promise<void> {
    if (!id.trim() || !org || !this.caps.allows(P.administracion.auditoria.listar)) return;
    const solicitud = ++this.solicitudDeTraza;
    const vigente = () => solicitud === this.solicitudDeTraza && this.caps.allows(P.administracion.auditoria.listar);
    this.traza.set({ id, org, estado: 'cargando', eventos: [] });
    const encontrados = new Map<string, Pick<ApiAuditEvent, 'id' | 'createdAt' | 'action' | 'entityType'>>();
    let total: number | undefined;
    let parcial = false;
    const size = 50;
    try {
      for (let page = 1; total === undefined || (page - 1) * size < total; page++) {
        const lote = await firstValueFrom(
          this.api.superAdminAudit(page, size, { traceId: id, organizationId: org, exactTrace: 'true' }),
        );
        if (!vigente()) return;
        total ??= lote.total;
        if (!Number.isSafeInteger(total) || total < 0 || lote.total !== total || lote.page !== page) {
          parcial = true;
          break;
        }
        for (const e of lote.items) {
          if (e.traceId !== id || e.organizationId !== org || encontrados.has(e.id)) {
            parcial = true;
            continue;
          }
          encontrados.set(e.id, { id: e.id, createdAt: e.createdAt, action: e.action, entityType: e.entityType });
        }
        if (page * size >= total || !lote.items.length) break;
      }
      const eventos = [...encontrados.values()].sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id),
      );
      if (vigente())
        this.traza.set({ id, org, estado: parcial || eventos.length !== total ? 'parcial' : 'completa', eventos });
    } catch {
      if (vigente()) this.traza.set({ id, org, estado: 'error', eventos: [] });
    }
  }

  cambiarAmbito(organizationId: string): void {
    if (this.filter().organizationId === organizationId) return;
    this.events.set([]);
    this.total.set(0);
    this.page.set(1);
    this.cerrarTraza();
    void this.cargar(1, { organizationId });
  }

  primeraPagina(): Promise<ApiPage<ApiAuditEvent>> {
    return firstValueFrom(this.api.superAdminAudit(1, this.size(), this.filter()));
  }

  aplicar(page: ApiPage<ApiAuditEvent>): void {
    this.events.set(page.items);
    this.page.set(page.page);
    this.total.set(page.total);
  }

  async cargar(page: number, filter: ApiAuditFilter = this.filter()): Promise<void> {
    if (!this.caps.allows(P.administracion.auditoria.listar)) return;
    const solicitud = ++this.solicitud;
    this.cerrarTraza();
    this.cargando.set(true);
    try {
      filter = { ...filter, organizationId: filter.organizationId ?? this.filter().organizationId };
      this.filter.set(filter);
      const auditoria = await firstValueFrom(this.api.superAdminAudit(page, this.size(), filter));
      if (solicitud === this.solicitud && this.caps.allows(P.administracion.auditoria.listar)) this.aplicar(auditoria);
    } catch {
      if (solicitud === this.solicitud) this.app.toast.set(this.i18n.t('admin.toast.loadFailed'));
    } finally {
      if (solicitud === this.solicitud) this.cargando.set(false);
    }
  }
}
