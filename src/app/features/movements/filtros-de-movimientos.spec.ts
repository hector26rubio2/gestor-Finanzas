import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { MovementsBookService } from '@shared/movements';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaSimulada } from '@testing/montaje-de-movimientos';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { MovementsTabComponent } from './movements-tab';
import { MovementsFachada } from './movements.fachada';

async function montar() {
  const transport = new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
    body: { items: [], hasNext: false, size: 25, total: 0 },
  });
  const montado = pruebaRender(MovementsTabComponent, {
    session: sesionDe().sinCapacidades().conCapacidad(P.movimientos.ver),
    providers: [provideRouter([]) as unknown as Provider, pantallaSimulada('expandido')],
    data: datosDe({
      movements: [],
      categories: [
        { id: 'cat-1', name: 'Mercado', icon: 'tag', color: '#000000', kind: 'expense' },
        { id: 'cat-2', name: 'Sueldo', icon: 'tag', color: '#000000', kind: 'income' },
      ] as never,
    }),
    transport,
  });
  montado.cambios();
  await montado.estable();
  const fachada = montado.fixture.debugElement.injector.get(MovementsFachada);
  const ultimoFiltro = () =>
    (transport.peticiones.filter((p) => p.path.endsWith('/movements/search')).at(-1)!.body as { filter: unknown })
      .filter as Record<string, unknown>;
  return { ...montado, fachada, ultimoFiltro };
}

describe('filtros de movimientos', () => {
  it('ofrece todas las categorías del usuario aunque la página no tenga movimientos', async () => {
    const { fachada } = await montar();

    const valores = fachada.opcionesDeCategoriaEnHoja().map((opcion) => opcion.value);

    expect(valores).toEqual(['all', 'Mercado', 'Sueldo', 'Sin categoría']);
  });

  it('fijar una categoría desde la búsqueda la pide al servidor', async () => {
    const { fachada, estable, ultimoFiltro } = await montar();

    fachada.fijarFiltrosDeLaTabla([{ id: 'p1', field: 'category', value: 'merc' }]);
    await estable();

    expect(ultimoFiltro()['categories']).toEqual(['cat-1']);
  });

  it('fijar "Sin categoría" pide los movimientos sin categoría', async () => {
    const { fachada, estable, ultimoFiltro } = await montar();

    fachada.fijarFiltrosDeLaTabla([{ id: 'p1', field: 'category', value: 'Sin categoría' }]);
    await estable();

    expect(ultimoFiltro()['uncategorized']).toBe(true);
  });

  it('no ofrece fijar por estado porque el servidor no filtra por estado', async () => {
    await montar();

    const columnas = TestBed.inject(MovementsBookService).movementColumns();
    const estado = columnas.find((columna) => columna.key === 'status') as { searchable?: boolean } | undefined;

    expect(estado?.searchable).toBe(false);
  });
});
