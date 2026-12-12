import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Dispositivo, Pantalla, TamanoDePantalla } from '@ui/pantalla';
import { CalendarTabComponent } from './calendar-tab';

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo) {
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder('GET /api/v1/calendar/projected', { body: [] })
    .responder('GET /api/v1/recurrences/inactive', { body: [] })
    .responder('GET /api/v1/recurrences', { body: [] });
  const montado = pruebaRender(CalendarTabComponent, {
    session: sesionDe().conCapacidad(P.calendario.ver, P.calendario.recurrencias.listar),
    data: datosDe(),
    transport,
    providers: [
      provideRouter([]) as unknown as Provider,
      { provide: Pantalla, useValue: { tamano: signal(tamano), dispositivo: signal(dispositivo) } },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Calendario por dispositivo', () => {
  it('móvil: mes de la composición móvil con puntos, día elegido y recurrentes en hoja, sin botones de granularidad', async () => {
    const { raiz, hay } = await montar('compacto', 'movil');

    expect(hay('calendario-movil')).toBe(true);
    expect(hay('calendario-mes-movil')).toBe(true);
    expect(hay('calendario-mes-compacto')).toBe(false);
    expect(hay('dia-elegido')).toBe(true);
    expect(hay('abrir-recurrentes')).toBe(true);
    expect(raiz.querySelector('[data-tour="calendario-vistas"]')).toBeNull();
    expect(hay('calendario-mes-grande')).toBe(false);
    expect(hay('calendario-escritorio')).toBe(false);
  });

  it('móvil: el día vacío es una línea compacta, las obligaciones usan el estado vacío y la acción de vista va a la cabecera', async () => {
    const { raiz } = await montar('compacto', 'movil');

    expect(raiz.querySelectorAll('[data-slot="dia-del-mes"] [data-slot="dia-sin-movimientos"]').length).toBe(1);
    expect(raiz.querySelectorAll('[data-slot="dia-del-mes"] fin-empty').length).toBe(0);
    expect(raiz.querySelectorAll('[data-slot="obligaciones"] fin-empty').length).toBeGreaterThanOrEqual(1);
    expect(raiz.querySelector('[data-slot="abrir-vista"]')).toBeNull();
  });

  it('móvil: elegir un día solo cambia la selección y no abre el inspector', async () => {
    const { raiz, cambios, store } = await montar('compacto', 'movil');

    const dia = [...raiz.querySelectorAll<HTMLElement>('[data-slot="calendar-day"]')].find(
      (boton) => boton.getAttribute('aria-pressed') === 'false' && !boton.className.includes('text-muted'),
    )!;
    dia.click();
    cambios();

    expect(dia.getAttribute('aria-pressed')).toBe('true');
    expect(store.inspector()).toBeNull();
  });

  it('tableta: mes compacto a la izquierda y panel de agenda con pestañas a la derecha', async () => {
    const { raiz, hay } = await montar('medio', 'tableta');

    expect(hay('calendario-tableta')).toBe(true);
    expect(hay('calendario-mes-compacto')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);
    expect(raiz.querySelector('[role="tablist"]')).not.toBeNull();
    expect(hay('calendario-movil')).toBe(false);
  });

  it('escritorio: mes grande con importes, obligaciones y recurrentes al lado', async () => {
    const { hay, raiz } = await montar('expandido', 'escritorio');

    expect(hay('calendario-escritorio')).toBe(true);
    expect(hay('calendario-mes-grande')).toBe(true);
    expect(hay('recurrentes')).toBe(true);
    expect(raiz.querySelector('[data-tour="calendario-proximos"]')).not.toBeNull();
    expect(hay('calendario-mes-compacto')).toBe(false);
  });

  it('ultra: mes, obligaciones, recurrentes y detalle del día a la vez', async () => {
    const { hay } = await montar('ultra', 'ultra');

    expect(hay('calendario-ultra')).toBe(true);
    expect(hay('calendario-mes-grande')).toBe(true);
    expect(hay('obligaciones')).toBe(true);
    expect(hay('recurrentes-y-dia')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);
  });
});
