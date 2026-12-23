import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import type { TamanoDePantalla } from '@ui/pantalla';
import { InspectorComponent } from './inspector';

const INVERSION = {
  id: 'inv-1',
  name: 'CDT Bancolombia',
  type: 'CDT',
  cost: 1_000_000,
  value: 1_100_000,
  currency: 'COP',
  units: 0,
  institution: 'Bancolombia',
  netContributions: 1_000_000,
  sinValoracion: false,
};

const OPERACIONES = [
  {
    movement: 'm1',
    type: 1,
    date: '2026-10-29',
    amount: { amount: '1000000', currency: 'COP' },
    quantity: null,
    unitPrice: null,
  },
  {
    movement: 'm2',
    type: 2,
    date: '2026-10-30',
    amount: { amount: '200000', currency: 'COP' },
    quantity: null,
    unitPrice: null,
    reversedBy: 'm2-r',
  },
];

const VALORIZACIONES = [
  { id: 'v1', date: '2026-10-31', value: { amount: '1100000', currency: 'COP' }, source: 3, reference: 'extracto' },
];

async function montar(tamano: TamanoDePantalla, permisos: string[] = [P.patrimonio.inversiones.editar]) {
  const transport = new TransportFalso()
    .responder('GET /api/v1/investments/inv-1/operations', { body: OPERACIONES })
    .responder('GET /api/v1/investments/inv-1/valuations', { body: VALORIZACIONES });
  const montado = pruebaRender(InspectorComponent, {
    session: sesionDe().conCapacidad(P.patrimonio.ver, ...permisos),
    data: datosDe({ investments: [INVERSION] as never }),
    providers: [provideRouter([{ path: '**', children: [] }]) as unknown as Provider, pantallaDe(tamano)],
    transport,
  });
  montado.store.inspector.set({ type: 'investment', id: 'inv-1' });
  montado.cambios();
  await montado.estable();
  await new Promise((listo) => setTimeout(listo));
  montado.cambios();
  return montado;
}

const ficha = () => document.body.querySelector<HTMLElement>('[data-slot="ficha-de-inversion-movil"]');
const una = (selector: string) => document.body.querySelector<HTMLElement>(selector);

describe('ficha de inversión en móvil', () => {
  afterEach(() => {
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('muestra una sola ficha con cabecera, valor grande, rejilla sin repetir el valor y las dos secciones', async () => {
    await montar('compacto');

    const detalle = una('app-inspector-ficha-inversion');
    expect(detalle?.querySelector('[data-slot="ficha-de-inversion-movil"]')).not.toBeNull();
    expect(detalle?.querySelector('[data-slot="inversion-informacion-general"]')).toBeNull();
    expect(una('[data-slot="nombre-de-inversion"]')?.textContent).toContain('CDT Bancolombia');
    expect(una('[data-slot="valor-de-inversion"]')?.textContent).toContain('1.100.000');
    const etiquetas = [...document.body.querySelectorAll('[data-slot="datos-de-inversion"] dt')].map((dt) =>
      dt.textContent?.trim(),
    );
    expect(etiquetas).not.toContain('Valor');
    expect(etiquetas).not.toContain('Instrumento');
    expect(etiquetas).toContain('Entidad');
    expect(una('[data-tour="detalle-operaciones"]')).not.toBeNull();
    expect(una('[data-tour="detalle-valorizaciones"]')).not.toBeNull();
    expect(document.body.querySelectorAll('[data-tour="detalle-datos"]').length).toBe(1);
  });

  it('las acciones fijas son Operación y Valorización del mismo tamaño y Editar vive en el menú de la cabecera', async () => {
    await montar('compacto');

    const barra = una('[data-slot="acciones-del-detalle"]')!;
    const botones = [...barra.querySelectorAll('button')];
    expect(botones.map((b) => b.textContent?.trim())).toEqual(['Operación', 'Valorización']);
    expect(botones.map((b) => b.getAttribute('aria-label'))).toEqual(['Registrar operación', 'Registrar valorización']);
    expect(barra.className).toContain('grid-cols-2');

    una('[data-slot="opciones-de-ficha"]')!.click();
    await new Promise((listo) => setTimeout(listo));
    const menu = document.body.querySelector('[data-slot="menu-de-ficha"]');
    expect(menu?.textContent).toContain('Editar');
    expect(menu?.textContent).toContain('Archivar inversión');
  });

  it('cada operación lleva «Reversar» dentro de un menú «⋯» y pide confirmación', async () => {
    const montado = await montar('compacto');

    const filas = [...document.body.querySelectorAll('[data-slot="fila-de-operacion"]')];
    expect(filas).toHaveLength(2);
    expect(document.body.querySelectorAll('[data-testid="reversar-operacion"]')).toHaveLength(0);
    expect(filas[0].querySelector('b.text-success')?.textContent).toContain('+');
    expect(filas[1].getAttribute('data-reversada')).toBe('true');

    filas[0].querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!.click();
    await new Promise((listo) => setTimeout(listo));
    const reversar = document.body.querySelector<HTMLButtonElement>('[data-testid="reversar-operacion"]')!;
    reversar.click();
    montado.cambios();

    expect(montado.component.f.pendingConfirm()?.kind).toBe('reverseInvestmentOperation');
  });

  it('sin permiso de edición no hay menú de cabecera ni menús de fila', async () => {
    await montar('compacto', []);

    expect(una('[data-slot="opciones-de-ficha"]')).toBeNull();
    expect(document.body.querySelectorAll('[data-slot="fila-de-operacion"] button[aria-haspopup="menu"]')).toHaveLength(
      0,
    );
  });

  it('en escritorio comparte la ficha plegable de Ultrawide y conserva las acciones', async () => {
    await montar('expandido');

    expect(ficha()).toBeNull();
    expect(una('[data-slot=inversion-informacion-general] app-inspector-ficha-generica')).not.toBeNull();
    expect(una('app-inspector-ficha-inversion > app-inspector-historial-inversion')).not.toBeNull();
    expect(una('details[data-tour=detalle-operaciones] summary')).not.toBeNull();
    expect(una('details[data-tour=detalle-valorizaciones] summary')).not.toBeNull();
    expect(una('[data-testid="reversar-operacion"]')).not.toBeNull();
    const textos = [...document.body.querySelectorAll('footer button')].map((b) => b.textContent?.trim());
    expect(textos).toContain('Editar');
    expect(textos).toContain('Registrar operación');
  });
});
