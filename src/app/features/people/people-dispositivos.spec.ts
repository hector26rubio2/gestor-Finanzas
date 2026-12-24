import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso, type RespuestaFalsa } from '@testing/transport-falso';
import { Dispositivo, Pantalla, TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { PeopleFachada } from './people.fachada';
import { PeopleTabComponent } from './people-tab';

const dinero = (amount: string) => ({ amount, currency: 'COP' });

async function montar(
  tamano: TamanoDePantalla,
  dispositivo: Dispositivo,
  apaisado = false,
  opciones: { posiciones?: RespuestaFalsa; soloPersonas?: boolean } = {},
) {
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
  if (opciones.posiciones) transport.responder('GET /api/v1/people/debt-positions', opciones.posiciones);
  const montado = pruebaRender(PeopleTabComponent, {
    session: opciones.soloPersonas
      ? sesionDe().conCapacidad(P.personas.ver)
      : sesionDe().conCapacidad(P.personas.ver, P.personas.deudas.listar, P.personas.obligaciones.listar),
    data: datosDe({
      people: [
        { id: 'ana', name: 'Ana', owed: 0, owing: 0 },
        { id: 'beto', name: 'Beto', owed: 0, owing: 0 },
      ],
    }),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: signal(dispositivo),
          orientacion: signal(orientacionDe(tamano, apaisado)),
        },
      },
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
  return {
    ...montado,
    raiz,
    fachada,
    transport,
    hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null,
  };
}

describe('Personas por dispositivo', () => {
  it('no confunde un 503 con saldo cero y permite volver a consultar', async () => {
    const { raiz, hay, transport, estable, cambios } = await montar('compacto', 'movil', false, {
      posiciones: { error: { status: 503 } },
    });

    expect(hay('personas-saldos-no-disponibles')).toBe(true);
    expect(hay('resumen-de-personas')).toBe(false);
    expect(raiz.textContent).not.toContain('Al día');

    transport.responder('GET /api/v1/people/debt-positions', {
      body: [{ counterparty: { id: 'ana', name: 'Ana' }, receivable: dinero('500000'), ownDebt: dinero('0') }],
    });
    raiz.querySelector<HTMLButtonElement>('[data-slot="personas-saldos-no-disponibles"] button')!.click();
    for (let i = 0; i < 3; i++) {
      cambios();
      await estable();
    }

    expect(hay('personas-saldos-no-disponibles')).toBe(false);
    expect(hay('resumen-de-personas')).toBe(true);
    expect(raiz.textContent).toContain('500.000');
  });

  it('un saldo vacío y la ausencia de permisos no se anuncian como error de servicio', async () => {
    const vacio = await montar('compacto', 'movil', false, { posiciones: { body: [] } });
    expect(vacio.hay('personas-saldos-no-disponibles')).toBe(false);
    expect(vacio.hay('lista-de-personas')).toBe(true);
  });

  it('sin permisos para saldos, el directorio no intenta consultar saldos', async () => {
    const { hay, transport } = await montar('compacto', 'movil', false, { soloPersonas: true });
    expect(hay('personas-saldos-no-disponibles')).toBe(false);
    expect(hay('lista-de-personas')).toBe(true);
    expect(transport.peticiones.some(({ path }) => /debt-positions|obligations/.test(path))).toBe(false);
  });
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

  it('móvil: mientras llegan los saldos no anuncia ceros ni «Al día»', async () => {
    const { raiz, hay, transport, cambios } = await montar('compacto', 'movil', false, {
      posiciones: { error: { status: 503 } },
    });
    transport.responder('GET /api/v1/people/debt-positions', { latenciaMs: 60_000, body: [] });
    raiz.querySelector<HTMLButtonElement>('[data-slot="personas-saldos-no-disponibles"] button')!.click();
    cambios();

    expect(raiz.querySelector('[data-slot="lista-de-personas"] [aria-busy="true"]')).not.toBeNull();
    expect(hay('fila-de-persona')).toBe(false);
    expect(raiz.querySelector('[data-slot="resumen-de-personas"]')?.textContent).not.toContain('$');
    expect(raiz.querySelector('[data-slot="grafica-de-saldos"]')?.classList).toContain('invisible');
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

  it('tableta vertical: tabla y ficha en un panel que se abre al tocar', async () => {
    const { raiz, fachada, hay, cambios, store } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-slot="personas-tableta"]')?.getAttribute('data-orientacion')).toBe('vertical');
    expect(hay('directorio-de-personas')).toBe(true);
    expect(hay('panel-de-ficha')).toBe(false);
    expect(fachada.panelAbierto()).toBe(false);
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')!.click();
    cambios();
    expect(fachada.personaElegida()?.id).toBe('ana');
    expect(fachada.panelAbierto()).toBe(true);
    expect(store.inspector()).toBeNull();
  });

  it.each([
    ['amplio', 'tableta', true, 'lista-de-personas'],
    ['expandido', 'escritorio', false, 'directorio-de-personas'],
    ['ultra', 'ultra', false, 'lista-de-personas'],
  ] as const)('%s: directorio con la ficha al lado', async (tamano, dispositivo, apaisado, directorio) => {
    const { raiz, fachada, hay, cambios, store } = await montar(tamano, dispositivo, apaisado);

    expect(hay(directorio)).toBe(true);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(raiz.querySelector('[data-slot="panel-de-ficha"]')?.textContent).toContain('Ana');
    raiz.querySelectorAll<HTMLButtonElement>('[data-slot="fila-de-persona"]')[1].click();
    cambios();
    expect(raiz.querySelector('[data-slot="panel-de-ficha"]')?.textContent).toContain('Beto');
    expect(fachada.panelAbierto()).toBe(false);
    raiz.querySelector<HTMLButtonElement>('[data-slot="editar-persona"]')!.click();
    expect(store.inspector()).toMatchObject({ type: 'person', id: 'beto' });
  });

  it('los saldos por persona llevan signo y la barra mayor llena el ancho', async () => {
    const { fachada } = await montar('expandido', 'escritorio');
    expect(fachada.saldosPorPersona().map(({ nombre, valor, porcentaje }) => [nombre, valor, porcentaje])).toEqual([
      ['Ana', 500000, 100],
      ['Beto', -90000, 18],
    ]);
  });

  it('escritorio pagina la tabla cuando crece el directorio', async () => {
    const { raiz, store, cambios } = await montar('expandido', 'escritorio');
    store.data.update((datos) => ({
      ...datos,
      people: Array.from({ length: 25 }, (_, i) => ({ id: 'p' + i, name: 'Persona ' + i, owed: 0, owing: 0 })),
    }));
    cambios();
    expect(raiz.querySelectorAll('[data-slot=fila-de-persona]')).toHaveLength(20);
    const pie = raiz.querySelector('[data-slot=paginacion-de-personas]')!;
    expect(pie.textContent).toMatch(/1[-–]20 de 25/);
    const siguiente = [...pie.querySelectorAll('button')].find((b) => b.textContent?.includes('siguiente'))!;
    siguiente.click();
    cambios();
    expect(raiz.querySelectorAll('[data-slot=fila-de-persona]')).toHaveLength(5);
    expect(pie.textContent).toMatch(/21[-–]25 de 25/);
  });
});
