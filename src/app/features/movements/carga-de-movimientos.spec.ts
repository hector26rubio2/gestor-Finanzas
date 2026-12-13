import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { MovementsBookService } from '@shared/movements';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { MovementsTabComponent } from './movements-tab';
import { pantallaSimulada } from '../../testing/montaje-de-movimientos';

describe('indicador de carga de Movimientos', () => {
  async function montar(filas: number) {
    const transport = new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
      body: { items: [], hasNext: false, size: 25, total: 0 },
    });
    const montado = pruebaRender(MovementsTabComponent, {
      session: sesionDe().conCapacidad(P.movimientos.ver),
      data: datosDe(),
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider, pantallaSimulada('expandido')],
      transport,
    });
    montado.cambios();
    await montado.estable();
    const book = montado.fixture.debugElement.injector.get(MovementsBookService);
    Object.defineProperty(book, 'movementRows', {
      value: () => new Array(filas).fill({ raw: { date: '2026-09-01' } }),
    });
    book.movementsLoading.set(true);
    montado.cambios();
    await montado.estable();
    montado.cambios();
    return montado.fixture.nativeElement as HTMLElement;
  }

  it('sin filas tapa la tabla con el esqueleto', async () => {
    const raiz = await montar(0);
    expect(raiz.querySelector('fin-skeleton')).not.toBeNull();
    expect(raiz.querySelector('[role="progressbar"]')).toBeNull();
  });

  it('con filas deja la tabla visible y muestra una barra de carga arriba', async () => {
    const raiz = await montar(3);
    expect(raiz.querySelector('fin-skeleton')).toBeNull();
    expect(raiz.querySelector('[role="progressbar"]')).not.toBeNull();
  });
});
