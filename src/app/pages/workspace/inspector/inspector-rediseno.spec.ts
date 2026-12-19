import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import type { Movement } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { InspectorComponent } from './inspector';

const AHORROS = { id: 'ahorros', name: 'Ahorros', type: 'savings' as const, currency: 'COP', openingBalance: 500_000 };

const movimiento = (id: string, description: string): Movement =>
  ({
    id,
    date: '2026-10-05',
    description,
    accountId: 'ahorros',
    category: 'Mercado',
    kind: 'expense',
    effect: 'expense',
    amount: -45_000,
    status: 'confirmed',
  }) as Movement;

async function abrir(inspector: { type: 'day' | 'movement'; id: string }, movimientos: Movement[]) {
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(P.cuentas.ver, P.movimientos.ver),
    data: datosDe({ accounts: [AHORROS], movements: movimientos }),
    providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider],
    transport: new TransportFalso(),
  });
  montado.store.inspector.set(inspector);
  montado.cambios();
  await montado.estable();
  montado.cambios();
  return montado;
}

describe('detalle rediseñado', () => {
  afterEach(() => {
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('el detalle del día lista los movimientos planos con divide-y y sin tarjetas por fila', async () => {
    await abrir({ type: 'day', id: '2026-10-05' }, [movimiento('m1', 'Supermercado'), movimiento('m2', 'Farmacia')]);

    const lista = document.body.querySelector<HTMLElement>('[data-slot="movimientos-del-dia"] ul');
    expect(lista).not.toBeNull();
    expect(lista!.className).toContain('divide-y');
    expect(lista!.querySelectorAll('li')).toHaveLength(2);
    expect(lista!.querySelector('button[class*="border"]')).toBeNull();
    expect(lista!.querySelector('.line-clamp-2')?.textContent).toContain('Supermercado');
  });

  it('el detalle del día no repite fecha ni operaciones como filas de datos', async () => {
    await abrir({ type: 'day', id: '2026-10-05' }, [movimiento('m1', 'Supermercado')]);

    expect(document.body.querySelector('[data-tour="detalle-datos"] dt')).toBeNull();
  });

  it('el detalle del movimiento muestra el concepto como título y debajo el monto', async () => {
    await abrir({ type: 'movement', id: 'm1' }, [movimiento('m1', 'Supermercado Exito')]);

    const concepto = document.body.querySelector<HTMLElement>('[data-slot="concepto"]');
    expect(concepto?.textContent).toContain('Supermercado Exito');
    expect(concepto!.className).toContain('font-semibold');
    expect(concepto!.nextElementSibling?.className).toContain('text-destructive');
  });

  it('el monto va en verde para ingresos y la cabecera lleva el icono de la clase', async () => {
    await abrir({ type: 'movement', id: 'm2' }, [
      { ...movimiento('m2', 'Nómina'), kind: 'income', effect: 'income', amount: 3_000_000 } as Movement,
    ]);

    expect(document.body.querySelector('[data-slot="monto-del-movimiento"]')?.className).toContain('text-success');
    expect(document.body.querySelector('[data-slot="cabecera-de-movimiento"] [data-clase="ingreso"]')).not.toBeNull();
  });

  it('muestra la fecha larga, oculta las filas sin dato y fija las acciones al pie', async () => {
    await abrir({ type: 'movement', id: 'm1' }, [movimiento('m1', 'Supermercado')]);

    const etiquetas = [...document.body.querySelectorAll('[data-tour="detalle-datos"] dt')].map((dt) => dt.textContent);
    expect(etiquetas.join('|')).not.toMatch(/Cuotas|Recurrencia|Préstamo/);
    expect(document.body.querySelector('[data-tour="detalle-datos"]')?.textContent).toMatch(/5 de octubre de 2026/);
    expect(document.body.querySelector('[data-slot="acciones-del-detalle"]')?.className).toContain('sticky');
  });

  it('permite volver al día del calendario cuando el movimiento se abrió desde ese día', async () => {
    const montado = await abrir({ type: 'movement', id: 'm1' }, [movimiento('m1', 'Supermercado')]);
    montado.store.calendarReturnDate.set('2026-10-05');
    montado.cambios();

    const botones = document.body.querySelectorAll<HTMLButtonElement>('app-inspector-ficha-movimiento button');
    const volver = [...botones].find((boton) => boton.textContent?.includes('Volver a movimientos del día'));
    expect(volver).toBeDefined();
    volver!.click();
    montado.cambios();
    await montado.estable();
    montado.cambios();
    expect(montado.store.inspector()).toMatchObject({ type: 'day', id: '2026-10-05' });
    expect(document.body.querySelector('app-inspector-ficha-movimiento')).toBeNull();
    expect(
      document.body.querySelector('app-inspector-dia [data-slot="movimientos-del-dia"] li')?.textContent,
    ).toContain('Supermercado');
  });
});
