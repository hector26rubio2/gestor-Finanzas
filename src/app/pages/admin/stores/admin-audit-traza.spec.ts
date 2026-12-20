import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdministrationApi, ApiAuditEvent, ApiPage } from '@core/api';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES } from '@core/state';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AdminAuditStore } from './admin-audit.store';

const evento = (id: string, createdAt: string, extra: Partial<ApiAuditEvent> = {}): ApiAuditEvent => ({
  id,
  createdAt,
  traceId: 'request-1',
  organizationId: 'org-1',
  action: 'updated',
  entityType: 'Organization',
  userId: null,
  entityId: null,
  changesJson: 'do not display',
  ...extra,
});
const pagina = (page: number, total: number, ...items: ApiAuditEvent[]): ApiPage<ApiAuditEvent> => ({
  page,
  size: 50,
  total,
  totalPages: Math.ceil(total / 50),
  hasNext: page * 50 < total,
  items,
});

function setup() {
  TestBed.resetTestingModule();
  const superAdminAudit = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      AdminAuditStore,
      { provide: AdministrationApi, useValue: { superAdminAudit } },
      { provide: AppStore, useValue: { toast: signal(null) } },
      { provide: CAPABILITIES, useValue: { allows: () => true } },
      { provide: I18nService, useValue: { t: (key: string) => key } },
    ],
  });
  return { store: TestBed.inject(AdminAuditStore), superAdminAudit };
}

describe('Audit timeline', () => {
  it('reads successive pages independently from the table and orders the result chronologically', async () => {
    const { store, superAdminAudit } = setup();
    const newer = Array.from({ length: 50 }, (_, i) => evento('n' + i, '2026-12-16T12:00:00Z'));
    superAdminAudit
      .mockReturnValueOnce(of(pagina(1, 51, ...newer)))
      .mockReturnValueOnce(of(pagina(2, 51, evento('old', '2026-12-16T11:00:00Z'))));
    store.filter.set({ action: 'other' });
    store.page.set(3);
    await store.abrirTraza('request-1', 'org-1');
    expect(superAdminAudit).toHaveBeenNthCalledWith(2, 2, 50, {
      traceId: 'request-1',
      organizationId: 'org-1',
      exactTrace: 'true',
    });
    expect(store.traza()?.estado).toBe('completa');
    expect(store.traza()?.eventos[0]?.id).toBe('old');
    expect(store.traza()?.eventos[0]).not.toHaveProperty('changesJson');
    expect(store.filter()).toEqual({ action: 'other' });
    expect(store.page()).toBe(3);
  });

  it('rejects prefix matches and another organization even when returned by an older backend', async () => {
    const { store, superAdminAudit } = setup();
    const good = evento('good', '2026-12-16T12:00:00Z');
    superAdminAudit.mockReturnValueOnce(
      of(
        pagina(
          1,
          3,
          good,
          { ...good, id: 'prefix', traceId: 'request-10' },
          { ...good, id: 'other', organizationId: 'org-2' },
        ),
      ),
    );
    await store.abrirTraza('request-1', 'org-1');
    expect(store.traza()?.estado).toBe('parcial');
    expect(store.traza()?.eventos.map((e) => e.id)).toEqual(['good']);
  });

  it('conserva registros validados cuando una página posterior no responde', async () => {
    const { store, superAdminAudit } = setup();
    const registros = Array.from({ length: 50 }, (_, i) => evento('n' + i, '2026-12-16T12:00:00Z'));
    superAdminAudit
      .mockReturnValueOnce(of(pagina(1, 51, ...registros)))
      .mockReturnValueOnce(throwError(() => new Error('sin conexión')));
    await store.abrirTraza('request-1', 'org-1');
    expect(store.traza()?.estado).toBe('parcial');
    expect(store.traza()?.eventos).toHaveLength(50);
  });

  it('informa una traza vacía sin crear eventos artificiales', async () => {
    const { store, superAdminAudit } = setup();
    superAdminAudit.mockReturnValueOnce(of(pagina(1, 0)));
    await store.abrirTraza('request-1', 'org-1');
    expect(store.traza()).toMatchObject({ estado: 'completa', eventos: [] });
  });

  it('ordena hitos por la precisión disponible y expone solo un código HTTP permitido', async () => {
    const { store, superAdminAudit } = setup();
    const entidad = { entityType: 'request.phase' };
    superAdminAudit.mockReturnValueOnce(
      of(
        pagina(
          1,
          3,
          evento('a', '2026-12-16T12:00:00.123031Z', {
            ...entidad,
            action: 'request.phase.completed',
            changesJson: '{"status":204,"extra":"no mostrar"}',
          }),
          evento('z', '2026-12-16T12:00:00.123001Z', {
            ...entidad,
            action: 'request.phase.authenticated',
            changesJson: '{"status":503}',
          }),
          evento('x', '2026-12-16T12:00:00.123040Z', {
            ...entidad,
            action: 'request.phase.completed',
            changesJson: '{"status":999}',
          }),
        ),
      ),
    );
    await store.abrirTraza('request-1', 'org-1');
    expect(store.traza()?.eventos.map((e) => [e.id, e.estadoHttp])).toEqual([
      ['z', undefined],
      ['a', 204],
      ['x', undefined],
    ]);
    expect(store.traza()?.eventos[1]).not.toHaveProperty('changesJson');
  });

  it('ignores an in-flight response after closing the timeline', async () => {
    const { store, superAdminAudit } = setup();
    const respuesta = new Subject<ApiPage<ApiAuditEvent>>();
    superAdminAudit.mockReturnValueOnce(respuesta);
    const pendiente = store.abrirTraza('request-1', 'org-1');
    store.cerrarTraza();
    respuesta.next(pagina(1, 0));
    await pendiente;
    expect(store.traza()).toBeNull();
  });
});
