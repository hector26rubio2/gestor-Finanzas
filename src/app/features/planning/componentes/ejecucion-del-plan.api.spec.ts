import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { DashboardsApi } from '@core/api';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { AppStore, CAPABILITIES } from '@core/state';
import { TransportFalso } from '@testing/transport-falso';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { EjecucionDelPlanApi, type ApiAccionDelPlan } from './ejecucion-del-plan.api';

const ruta = '/api/v1/planning/execution/purchases';
const accion = (id: string, cambios: Partial<ApiAccionDelPlan> = {}): ApiAccionDelPlan => ({
  id,
  planId: 'plan-a',
  key: id,
  type: 'compra',
  month: '2027-03-01',
  name: id,
  amount: 2500,
  currency: 'COP',
  ...cambios,
});

function montar(transport: TransportFalso) {
  TestBed.resetTestingModule();
  const permisos = signal(new Set(['planificacion.compras.ver', 'planificacion.planes.crear']));
  TestBed.configureTestingModule({
    providers: [
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: API_TRANSPORT, useValue: transport },
      { provide: CAPABILITIES, useValue: { allows: (p: string) => permisos().has(p) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set(USUARIO_DE_PRUEBA);
  store.organization.set({ id: 'organizacion-a' } as never);
  const api = TestBed.inject(EjecucionDelPlanApi);
  return { api, permisos, dashboards: TestBed.inject(DashboardsApi), store };
}

describe('Caché de acciones publicadas de planes', () => {
  it('descarta datos y respuesta antigua al revocar permiso aunque se vuelva a otorgar al mismo usuario', async () => {
    const transport = new TransportFalso().responder(`GET ${ruta}`, { body: [accion('vieja')] });
    const { api, permisos } = montar(transport);
    await api.actualizar('plan.compras');
    expect(api.acciones()['plan.compras']?.[0].id).toBe('vieja');
    transport.responder(`GET ${ruta}`, { body: [accion('tardia')], latenciaMs: 30 });
    const antigua = api.actualizar('plan.compras');
    permisos.set(new Set());
    expect(api.acciones()).toEqual({});
    permisos.set(new Set(['planificacion.compras.ver']));
    expect(api.acciones()).toEqual({});
    await antigua;
    expect(api.acciones()).toEqual({});
    transport.responder(`GET ${ruta}`, { body: [accion('autorizada')] });
    await api.actualizarVisibles();
    expect(api.acciones()['plan.compras']?.[0].id).toBe('autorizada');
  });

  it('conserva pendientes por defecto, elimina solo pendientes solicitados y descarta GET anterior al borrado', async () => {
    const pendiente = accion('pendiente');
    const confirmada = accion('confirmada', { confirmedAt: '2026-12-24T00:00:00Z', movementId: 'm1' });
    const otra = accion('otra', { planId: 'plan-b' });
    const anteriores = [pendiente, confirmada, otra];
    const transport = new TransportFalso()
      .responder(`GET ${ruta}`, { body: anteriores })
      .responder('DELETE /api/v1/planning/plans/purchases/plan-a', { body: undefined });
    const { api, dashboards } = montar(transport);
    await api.actualizar('plan.compras');
    await firstValueFrom(dashboards.borrar('plan.compras', 'plan-a', 'keep'));
    expect(api.acciones()['plan.compras']).toEqual(anteriores);
    transport.responder(`GET ${ruta}`, { body: anteriores, latenciaMs: 50 });
    const anterior = api.actualizar('plan.compras');
    transport.responder(`GET ${ruta}`, { body: [confirmada, otra] });
    await firstValueFrom(dashboards.borrar('plan.compras', 'plan-a', 'delete'));
    expect(api.acciones()['plan.compras']).toEqual([confirmada, otra]);
    await anterior;
    expect(api.acciones()['plan.compras']).toEqual([confirmada, otra]);
  });

  it('hace visible una consulta fallida y permite reintentar solo objetivos autorizados', async () => {
    const transport = new TransportFalso().responder(`GET ${ruta}`, { error: { status: 500 } });
    const { api } = montar(transport);
    await api.actualizarVisibles();
    expect(api.fallo()).toBe(true);
    transport.responder(`GET ${ruta}`, { body: [accion('recuperada')] });
    await api.actualizarVisibles();
    expect(api.fallo()).toBe(false);
    expect(api.acciones()['plan.compras']?.[0].id).toBe('recuperada');
    expect(transport.peticiones.map((p) => p.path)).toEqual([ruta, ruta]);
  });
  it('oculta el contenido cuando servidor devuelve 403 aunque aún no cambie el permiso local', async () => {
    const transport = new TransportFalso().responder(`GET ${ruta}`, { body: [accion('protegida')] });
    const { api } = montar(transport);
    await api.actualizar('plan.compras');
    expect(api.acciones()['plan.compras']?.[0].id).toBe('protegida');
    transport.responder(`GET ${ruta}`, { error: { status: 403 } });
    await api.actualizarVisibles();
    expect(api.objetivosVisibles()).toContain('plan.compras');
    expect(api.acciones()['plan.compras']).toBeUndefined();
    expect(api.denegado('plan.compras')).toBe(true);
    expect(api.fallo()).toBe(true);
  });
});
