import { signal, type Provider } from '@angular/core';
import { DeferBlockState } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Pantalla } from '@ui/pantalla';
import { ReportsFachada } from './reports.fachada';
import { ReportsTabComponent } from './reports-tab';

const vacia = { items: [], page: 1, size: 100, total: 0, totalPages: 0, hasNext: false };

describe('estados de Reportes', () => {
  it.each(['escritorio', 'tableta', 'movil', 'ultra'])(
    'el error del resumen no elimina la navegación ni el Explorador en %s',
    async (dispositivo) => {
      let responderConError = true;
      const transport = new TransportFalso()
        .responder('POST /api/v1/movements/search', () =>
          responderConError ? { error: { status: 503 }, latenciaMs: 20 } : { body: vacia },
        )
        .responder('GET /api/v1/reports/saved', { body: [] });
      const { fixture, cambios, store } = pruebaRender(ReportsTabComponent, {
        session: sesionDe(),
        transport,
        providers: [
          provideRouter([]) as unknown as Provider,
          {
            provide: Pantalla,
            useValue: {
              dispositivo: signal(dispositivo),
              orientacion: signal('vertical'),
              tamano: signal('expandido'),
            },
          },
        ],
      });
      const f = fixture.debugElement.injector.get(ReportsFachada);
      const raiz = fixture.nativeElement as HTMLElement;
      store.remoteState.set('ready');
      cambios();
      for (const bloque of await fixture.getDeferBlocks()) await bloque.render(DeferBlockState.Complete);
      await vi.waitFor(() => {
        cambios();
        expect(raiz.querySelector('[data-slot="error-de-reporte"]')).not.toBeNull();
      });
      expect(raiz.querySelector('fin-pestanas-de-reportes')).not.toBeNull();
      expect(f.exportacionBloqueada()).toBe(true);
      responderConError = false;
      f.seccion.set('explorer');
      await vi.waitFor(() => {
        cambios();
        expect(raiz.querySelector('fin-explorador-de-reportes')).not.toBeNull();
        expect(raiz.querySelector('[data-slot="error-de-reporte"]')).toBeNull();
      });
    },
  );
});
