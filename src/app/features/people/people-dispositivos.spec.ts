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

  it.each([
    ['medio', false, 'vertical'],
    ['amplio', true, 'horizontal'],
  ] as const)('tableta %s: reutiliza el directorio y abre la ficha lateral', async (tamano, apaisada, orientacion) => {
    const { raiz, fachada, hay, cambios, store } = await montar(tamano, 'tableta', apaisada);

    expect(raiz.querySelector('[data-slot="personas-tableta"]')?.getAttribute('data-orientacion')).toBe(orientacion);
    expect(hay('personas-directorio-compacto')).toBe(true);
    expect(hay('directorio-personas-ultra')).toBe(true);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(hay('panel-de-ficha')).toBe(false);
    expect(store.inspector()).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')!.click();
    cambios();
    expect(fachada.personaElegida()?.id).toBe('ana');
    expect(store.inspector()).toMatchObject({ type: 'person', id: 'ana' });
    expect(raiz.querySelector('table')).not.toBeNull();
  });

  it('tableta horizontal adapta los ejes a la gráfica ancha sin alterar los de vertical', async () => {
    const { fachada } = await montar('amplio', 'tableta', true);
    expect(fachada.balancesOption()).toMatchObject({
      grid: { left: 60, top: 22, containLabel: false },
      xAxis: { type: 'category' },
      yAxis: { type: 'value', splitNumber: 2 },
    });

    const vertical = await montar('medio', 'tableta');
    expect(vertical.fachada.balancesOption()).toMatchObject({
      xAxis: { type: 'value', splitNumber: 3 },
      yAxis: { type: 'category' },
    });
  });

  it('escritorio: reutiliza el directorio y abre la ficha sin sustituir la tabla', async () => {
    const { raiz, hay, store, cambios } = await montar('expandido', 'escritorio');

    expect(hay('personas-escritorio')).toBe(true);
    expect(hay('personas-directorio-compacto')).toBe(true);
    expect(hay('panel-de-ficha')).toBe(false);
    expect(hay('grafica-de-saldos')).toBe(true);
    expect(raiz.querySelector('table')).not.toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')!.click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'person', id: 'ana' });
    expect(raiz.querySelector('table')).not.toBeNull();
  });

  it('ultrawide: directorio amplio y detalle bajo demanda sin columnas vacias', async () => {
    const { raiz, hay, cambios, store, fachada } = await montar('ultra', 'ultra');
    expect(hay('personas-ultra')).toBe(true);
    expect(hay('directorio-personas-ultra')).toBe(true);
    expect(raiz.querySelector('[data-slot=grafica-de-saldos] fin-chart')).not.toBeNull();
    expect(hay('panel-de-ficha')).toBe(false);
    expect(hay('panel-de-historial')).toBe(false);
    expect(hay('abonos-de-persona')).toBe(false);
    expect(fachada.personaElegida()).toBeNull();
    raiz.querySelector<HTMLButtonElement>('[data-slot="fila-de-persona"]')!.click();
    cambios();
    expect(store.inspector()).toMatchObject({ type: 'person', id: 'ana' });
  });
  it('ultrawide pagina solo la tabla cuando crece el directorio', async () => {
    const { raiz, store, cambios } = await montar('ultra', 'ultra');
    store.data.update((datos) => ({
      ...datos,
      people: Array.from({ length: 25 }, (_, i) => ({ id: 'p' + i, name: 'Persona ' + i, owed: 0, owing: 0 })),
    }));
    cambios();
    expect(raiz.querySelectorAll('[data-slot=fila-de-persona]')).toHaveLength(20);
    expect(raiz.querySelector('[data-slot=grafica-de-saldos] fin-grafica-fantasma')).not.toBeNull();
    const pie = raiz.querySelector('[data-slot=paginacion-personas-ultra]')!;
    expect(pie.textContent).toMatch(/1[-–]20 de 25/);
    const siguiente = [...pie.querySelectorAll('button')].find((b) => b.textContent?.includes('siguiente'))!;
    siguiente.click();
    cambios();
    expect(raiz.querySelectorAll('[data-slot=fila-de-persona]')).toHaveLength(5);
    expect(pie.textContent).toMatch(/21[-–]25 de 25/);
  });
});
