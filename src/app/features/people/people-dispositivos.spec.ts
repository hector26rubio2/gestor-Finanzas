import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Dispositivo, Pantalla, TamanoDePantalla } from '@ui/pantalla';
import { PeopleFachada } from './people-fachada';
import { PeopleTabComponent } from './people-tab';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo) {
  const transport = new TransportFalso()
    .responder('GET /api/v1/people/debt-positions', {
      body: [
        {
          counterparty: { id: 'ana', name: 'Ana' },
          receivable: dinero('500000'),
          ownDebt: dinero('0'),
          asOf: '2026-11-01',
        },
        {
          counterparty: { id: 'beto', name: 'Beto' },
          receivable: dinero('0'),
          ownDebt: dinero('90000'),
          asOf: '2026-11-01',
        },
      ],
    })
    .responder('GET /api/v1/obligations', { body: [] });
  const montado = pruebaRender(PeopleTabComponent, {
    session: sesionDe().conCapacidad(P.personas.ver, P.personas.deudas.listar, P.personas.obligaciones.listar),
    data: datosDe({
      people: [
        { id: 'ana', name: 'Ana', owed: 0, owing: 0 },
        { id: 'beto', name: 'Beto', owed: 0, owing: 0 },
      ],
    }),
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivo) } },
    ],
    transport,
  });
  montado.store.organization.set({ id: 'o1', name: 'Personal' });
  montado.store.remoteState.set('ready');
  for (let i = 0; i < 4; i++) {
    montado.cambios();
    await montado.estable();
  }
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const fachada = montado.fixture.debugElement.injector.get(PeopleFachada);
  return { ...montado, raiz, fachada, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Personas por dispositivo', () => {
  it('móvil: resumen, lista y gráfica, sin tabla', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('personas-movil')).toBe(true);
    expect(hay('resumen-de-personas')).toBe(true);
    expect(hay('lista-de-personas')).toBe(true);
    expect(raiz.querySelectorAll('fin-carrusel-paginas').length).toBe(0);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(raiz.querySelector('table')).toBeNull();
    expect(hay('personas-escritorio')).toBe(false);
  });

  it('sin deudas abiertas la fila no muestra chip de estado', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelectorAll('[data-slot="fila-de-persona"]').length).toBe(2);
    expect(raiz.querySelector('[data-slot="fila-de-persona"] fin-chip-estado')).toBeNull();
  });

  it('móvil: tocar una persona la elige y abre su ficha en una hoja', async () => {
    const { raiz, fachada, cambios, estable } = await montar('compacto', 'movil');

    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')?.click();
    cambios();
    await estable();
    cambios();

    expect(fachada.personaElegida()?.name).toBe('Ana');
    expect(document.body.querySelector('[data-slot="ficha-de-persona"]')).not.toBeNull();
  });

  it('tableta vertical: lista a lo ancho y ficha en hoja lateral al elegir', async () => {
    const { raiz, fachada, hay, cambios } = await montar('medio', 'tableta');

    expect(hay('personas-tableta')).toBe(true);
    expect(hay('lista-de-personas')).toBe(true);
    expect(raiz.querySelector('[data-slot="panel-de-ficha"] [data-slot="ficha-de-persona"]')).toBeNull();
    expect(fachada.personaElegida()).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')?.click();
    cambios();
    expect(fachada.personaElegida()?.id).toBe('ana');
    expect(document.body.querySelector('[data-slot="hoja-contenido"] [data-slot="ficha-de-persona"]')).not.toBeNull();
    expect(raiz.querySelector('table')).toBeNull();
  });

  it('tableta horizontal: lista a la izquierda y ficha de la primera persona a la derecha', async () => {
    const { raiz, fachada, hay, cambios } = await montar('amplio', 'tableta');

    cambios();
    expect(hay('panel-de-ficha')).toBe(true);
    expect(fachada.personaElegida()?.id).toBe('ana');
    expect(raiz.querySelector('[data-slot="panel-de-ficha"] [data-slot="ficha-de-persona"]')).not.toBeNull();
    expect(hay('ficha-vacia')).toBe(false);
  });

  it('escritorio: tabla de personas, gráfica y ficha lateral', async () => {
    const { raiz, hay } = await montar('expandido', 'escritorio');

    expect(hay('personas-escritorio')).toBe(true);
    expect(hay('tabla-de-personas')).toBe(true);
    expect(hay('panel-lateral')).toBe(true);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(hay('ficha-de-persona')).toBe(true);
    expect(raiz.querySelector('table')).not.toBeNull();
  });

  it('ultrawide: lista, ficha e historial a la vez', async () => {
    const { hay } = await montar('ultra', 'ultra');

    expect(hay('personas-ultra')).toBe(true);
    expect(hay('lista-de-personas')).toBe(true);
    expect(hay('panel-de-ficha')).toBe(true);
    expect(hay('panel-de-historial')).toBe(true);
  });
});
