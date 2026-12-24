import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { type Dispositivo, Pantalla, type TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { PlanningTabComponent } from './planning-tab';

const transporte = () =>
  new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder(/^GET \/api\/v1\/people\/debt-positions/, { body: [] })
    .responder(/^GET \/api\/v1\/planning\/plans/, { body: [] });

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, apaisado = false) {
  const montado = pruebaRender(PlanningTabComponent, {
    session: sesionDe().conCapacidad(
      P.planificacion.deudas.ver,
      P.planificacion.compras.ver,
      P.planificacion.vacaciones.ver,
      P.planificacion.inversiones.ver,
    ),
    data: datosDe(),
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
    transport: transporte(),
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Planificación por dispositivo', () => {
  const abrir = (raiz: HTMLElement, seccion: string) =>
    [...raiz.querySelectorAll<HTMLElement>('[data-slot=secciones-del-plan] button, fin-segmented button')]
      .find((boton) => boton.textContent?.trim() === seccion)!
      .click();

  it('móvil: abre en Presupuestos y el simulador no se carga hasta entrar en él', async () => {
    const { raiz, hay, cambios } = await montar('compacto', 'movil');

    expect(hay('planificacion-movil')).toBe(true);
    expect(hay('periodo')).toBe(true);
    expect(hay('presupuestos')).toBe(true);
    expect(hay('panel-simulador')).toBe(false);

    abrir(raiz, 'Metas');
    cambios();
    expect(hay('metas')).toBe(true);
    expect(hay('presupuestos')).toBe(false);

    abrir(raiz, 'Simulador');
    cambios();
    expect(hay('panel-simulador')).toBe(true);
    expect(hay('parametros')).toBe(true);
    expect(hay('centro-de-planificacion')).toBe(true);
  });

  it('móvil: los escenarios se abren desde el simulador y se vuelve sin perderlo', async () => {
    const { raiz, hay, cambios } = await montar('compacto', 'movil');
    abrir(raiz, 'Simulador');
    cambios();
    const centro = raiz.querySelector('fin-centro-de-planificacion');

    raiz.querySelector<HTMLButtonElement>('[data-slot=alternar-escenarios]')!.click();
    cambios();
    expect(hay('plan-escenarios')).toBe(true);
    raiz.querySelector<HTMLButtonElement>('[data-slot=alternar-escenarios]')!.click();
    cambios();
    expect(hay('plan-escenarios')).toBe(false);
    expect(raiz.querySelector('fin-centro-de-planificacion')).toBe(centro);
  });

  it.each([
    ['tableta vertical', 'medio', 'tableta', false],
    ['tableta horizontal', 'amplio', 'tableta', true],
    ['escritorio', 'expandido', 'escritorio', false],
    ['ultra', 'ultra', 'ultra', false],
  ] as const)('%s: cuatro secciones y el simulador completo', async (nombre, tamano, dispositivo, apaisado) => {
    const { raiz, hay, cambios } = await montar(tamano, dispositivo, apaisado);

    expect(raiz.querySelectorAll('[data-slot=secciones-del-plan] button')).toHaveLength(4);
    expect(hay('barra-planificacion')).toBe(true);
    expect(hay('panel-parametros')).toBe(true);
    expect(hay('contexto-del-plan')).toBe(nombre === 'ultra');
    expect(raiz.querySelectorAll('[data-slot=lienzo-proyeccion] [role=tab]')).toHaveLength(7);
    raiz.querySelector<HTMLButtonElement>('#brn-tabs-label-caja')!.click();
    cambios();
    expect(hay('liquidez-grafica')).toBe(true);
    raiz.querySelector<HTMLButtonElement>('#brn-tabs-label-seguimiento')!.click();
    cambios();
    expect(raiz.querySelector('fin-seguimiento-de-ejecucion')).not.toBeNull();

    abrir(raiz, 'Presupuestos');
    cambios();
    expect(hay('plan-presupuestos')).toBe(true);
    expect(hay('plan-presupuesto-detalle')).toBe(nombre !== 'tableta vertical');
    expect(raiz.querySelector('fin-simulador-del-plan')?.classList).toContain('hidden!');

    abrir(raiz, 'Metas');
    cambios();
    expect(hay('panel-metas')).toBe(true);

    abrir(raiz, 'Escenarios');
    cambios();
    expect(hay('plan-escenarios')).toBe(true);
    expect(raiz.querySelector('fin-simulador-del-plan')?.classList).not.toContain('hidden!');
  });
});
