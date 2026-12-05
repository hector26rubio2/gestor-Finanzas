import { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import type { Movement } from '@core/state';
import type { TamanoDePantalla } from '@ui/pantalla';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { MovementsTabComponent } from './movements-tab';

const movimiento = (id: string, extra: Partial<Movement>): Movement => ({
  id,
  date: '2026-09-02',
  description: `Movimiento ${id}`,
  accountId: 'cuenta-1',
  category: 'Mercado',
  kind: 'expense',
  amount: -1000,
  status: 'confirmed',
  ...extra,
});

describe('Movimientos según el modo de pantalla', () => {
  async function montar(tamano: TamanoDePantalla) {
    const datos = datosDe({
      movements: [
        movimiento('uno', {}),
        movimiento('dos', { category: 'Sueldo', kind: 'income', amount: 5000 }),
        movimiento('tres', { date: '2026-09-01', status: 'pending' }),
      ],
    });
    const montado = pruebaRender(MovementsTabComponent, {
      session: sesionDe().conCapacidad(P.movimientos.ver),
      data: datos,
      providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider, pantallaDe(tamano)],
      transport: new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
        body: { items: [], hasNext: false, size: 25, total: 3 },
      }),
    });
    montado.cambios();
    await montado.estable();
    datos.aplicarEn(montado.store);
    montado.cambios();
    return montado;
  }

  it('en móvil muestra búsqueda, chips y la lista agrupada por día sin tabla', async () => {
    const montado = await montar('compacto');
    const raiz = montado.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('[role="search"] input')).not.toBeNull();
    expect(raiz.querySelectorAll('[data-slot="chips-de-periodo"] button').length).toBe(5);
    expect(raiz.querySelectorAll('[data-slot="grupo-de-dia"]').length).toBe(2);
    expect(raiz.querySelectorAll('fin-fila-movimiento').length).toBe(3);
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('en móvil el chip de categoría deja solo esa categoría', async () => {
    const montado = await montar('compacto');
    const raiz = montado.fixture.nativeElement as HTMLElement;
    const chips = [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot="chips-de-categoria"] button')];
    chips.find((chip) => chip.textContent?.trim() === 'Sueldo')?.click();
    montado.cambios();
    expect(raiz.querySelectorAll('fin-fila-movimiento').length).toBe(1);
  });

  it('en tableta y escritorio muestra la tabla con chips de estado y sin lista móvil', async () => {
    const montado = await montar('expandido');
    const raiz = montado.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('table')).not.toBeNull();
    expect(raiz.querySelector('[data-slot="lista-movil"]')).toBeNull();
    expect(raiz.querySelectorAll('[data-slot="chip-estado"]').length).toBeGreaterThan(0);
    expect(raiz.querySelector('[data-slot="panel-derecho"]')).toBeNull();
  });

  it('en ultrawide agrega el panel de resumen del periodo', async () => {
    const montado = await montar('ultra');
    const raiz = montado.fixture.nativeElement as HTMLElement;
    const panel = raiz.querySelector('[data-slot="panel-derecho"]');
    expect(panel).not.toBeNull();
    expect(panel?.querySelector('[data-slot="resumen-del-periodo"]')).not.toBeNull();
    expect(panel?.querySelectorAll('[data-slot="categorias-principales"] li').length).toBeGreaterThan(0);
  });
});
