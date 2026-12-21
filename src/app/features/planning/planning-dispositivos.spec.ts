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
  it('móvil: pestañas Presupuesto/Metas, chip de periodo y simulador en hoja, no apilado', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('planificacion-movil')).toBe(true);
    expect(hay('periodo')).toBe(true);
    expect(hay('presupuestos')).toBe(true);
    expect(hay('abrir-simulador')).toBe(true);
    expect(hay('parametros')).toBe(false);
    expect(hay('graficas')).toBe(false);
    expect(raiz.querySelector('fin-segmented')).not.toBeNull();
    expect(hay('planificacion-escritorio')).toBe(false);
  });

  it('móvil: la pestaña Metas reemplaza a los presupuestos', async () => {
    const { raiz, hay, cambios } = await montar('compacto', 'movil');
    const botones = [...raiz.querySelectorAll<HTMLElement>('fin-segmented button')];

    botones[1].click();
    cambios();

    expect(hay('metas')).toBe(true);
    expect(hay('presupuestos')).toBe(false);
  });

  it('tableta horizontal: navegación lateral, tabla de presupuestos y detalle persistente', async () => {
    const { raiz, hay, cambios } = await montar('amplio', 'tableta', true);

    expect(raiz.querySelector('[data-orientacion]')?.getAttribute('data-orientacion')).toBe('horizontal');
    expect(hay('navegacion-del-plan')).toBe(true);
    expect(raiz.querySelectorAll('[data-slot="seccion-plan"]')).toHaveLength(4);
    expect(hay('tabla-de-presupuestos') || hay('plan-tableta-presupuestos')).toBe(true);
    expect(hay('panel-de-presupuesto')).toBe(true);
    expect(hay('abrir-simulador')).toBe(false);
    expect(raiz.querySelector('fin-segmented')).toBeNull();

    raiz.querySelectorAll<HTMLElement>('[data-slot="seccion-plan"]')[2].click();
    cambios();
    expect(hay('formulario-del-simulador')).toBe(true);
    expect(hay('resultado-del-simulador')).toBe(true);
  });

  it('tableta vertical: segmentado arriba y sin navegación lateral ni panel persistente', async () => {
    const { raiz, hay, cambios } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-orientacion]')?.getAttribute('data-orientacion')).toBe('vertical');
    expect(raiz.querySelector('fin-segmented')).not.toBeNull();
    expect(hay('navegacion-del-plan')).toBe(false);
    expect(hay('panel-de-presupuesto')).toBe(false);

    raiz.querySelectorAll<HTMLElement>('fin-segmented button')[1].click();
    cambios();
    expect(hay('plan-tableta-metas')).toBe(true);
  });

  it('escritorio reutiliza el centro completo con pestañas y seguimiento', async () => {
    const { hay, raiz, cambios } = await montar('expandido', 'escritorio');

    expect(hay('planificacion-escritorio')).toBe(true);
    expect(hay('panel-presupuestos')).toBe(true);
    expect(hay('panel-metas')).toBe(true);
    expect(hay('panel-simulador')).toBe(true);
    expect(hay('parametros')).toBe(true);
    expect(hay('centro-de-planificacion')).toBe(true);
    expect(hay('proyeccion-compacta')).toBe(false);
    expect(raiz.querySelectorAll('[data-slot=lienzo-proyeccion] [role=tab]')).toHaveLength(7);
    raiz.querySelector<HTMLButtonElement>('#brn-tabs-label-caja')!.click();
    cambios();
    expect(hay('liquidez-grafica')).toBe(true);
    raiz.querySelector<HTMLButtonElement>('#brn-tabs-label-seguimiento')!.click();
    cambios();
    expect(raiz.querySelector('fin-seguimiento-de-ejecucion')).not.toBeNull();
    expect(hay('abrir-simulador')).toBe(false);
  });

  it('ultra: presupuestos, metas, parámetros y simulador a la vez', async () => {
    const { hay, raiz, cambios } = await montar('ultra', 'ultra');

    expect(hay('planificacion-ultra')).toBe(true);
    expect(hay('panel-presupuestos')).toBe(true);
    expect(hay('panel-metas')).toBe(true);
    expect(hay('panel-parametros')).toBe(true);
    expect(hay('panel-simulador')).toBe(true);
    expect(hay('metricas')).toBe(true);
    expect(hay('centro-de-planificacion')).toBe(true);
    expect(raiz.querySelector('#brn-tabs-content-saldo h3')).not.toBeNull();
    expect(hay('liquidez-grafica')).toBe(false);
    raiz.querySelector<HTMLButtonElement>('#brn-tabs-label-caja')?.click();
    cambios();
    expect(hay('liquidez-grafica')).toBe(true);
    expect(hay('graficas')).toBe(false);
  });
});
