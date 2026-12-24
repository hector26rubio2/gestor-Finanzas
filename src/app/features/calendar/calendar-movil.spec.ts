import { type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { CalendarTabComponent } from './calendar-tab';

const VISA = {
  id: 'visa',
  name: 'Visa Oro',
  type: 'credit' as const,
  currency: 'COP',
  openingBalance: 0,
  cutDay: 15,
  dueDay: 5,
};
const AHORROS = { id: 'cuenta-1', name: 'Ahorros', type: 'savings' as const, currency: 'COP', openingBalance: 0 };

const gasto = (id: string, date: string, description: string) => ({
  id,
  date,
  description,
  accountId: 'cuenta-1',
  category: 'Mercado',
  kind: 'expense' as const,
  amount: -45900,
  status: 'confirmed' as const,
});

async function montar() {
  const transport = new TransportFalso()
    .responder(/^POST \/api\/v1\/movements\/search/, { body: { items: [], hasNext: false } })
    .responder('GET /api/v1/recurrences/inactive', { body: [] })
    .responder('GET /api/v1/recurrences', { body: [] })
    .responder('GET /api/v1/calendar/projected', { body: [] });
  const montado = pruebaRender(CalendarTabComponent, {
    session: sesionDe().conCapacidad(P.calendario.ver, P.calendario.recurrencias.listar),
    data: datosDe({
      accounts: [AHORROS, VISA],
      movements: [gasto('m-10', '2026-12-10', 'Mercado del jueves'), gasto('m-5', '2026-12-05', 'Arriendo')],
    }),
    providers: [provideRouter([]) as unknown as Provider, pantallaDe('compacto')],
    transport,
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  const dia = (iso: string) =>
    [...raiz.querySelectorAll<HTMLElement>('[data-slot="calendar-day"]')].find((boton) =>
      boton.getAttribute('aria-label')?.includes(iso),
    );
  const diaNumero = (numero: string, actual = true) =>
    [...raiz.querySelectorAll<HTMLElement>('[data-slot="calendar-day"]')].find(
      (boton) =>
        boton.querySelector('b')?.textContent?.trim() === numero && (boton.dataset['current'] === 'true') === actual,
    )!;
  return { ...montado, raiz, dia, diaNumero };
}

describe('calendario móvil', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 11, 12));
  });
  afterEach(() => vi.useRealTimers());

  it('semana móvil lista siete días y los movimientos sin celdas horarias vacías', async () => {
    const { raiz, cambios, component } = await montar();
    component.fachada.setCalendarView('week');
    cambios();
    const semana = raiz.querySelector('[data-slot=calendario-semana-lista]')!;
    expect(semana).not.toBeNull();
    expect(semana.querySelectorAll('[data-slot=calendar-day]')).toHaveLength(7);
    expect(semana.querySelector('[data-slot=calendar-hour]')).toBeNull();
    expect(semana.textContent).toContain('Mercado del jueves');
    expect(semana.textContent).not.toContain('Arriendo');
  });

  it('la rejilla muestra solo las semanas con días del mes: cinco en diciembre de 2026', async () => {
    const { raiz } = await montar();

    expect(raiz.querySelectorAll('[data-slot="calendar-day"]').length).toBe(35);
    expect(raiz.querySelectorAll('[role="grid"] [role="row"]').length).toBe(6);
    expect(raiz.querySelectorAll('[role="columnheader"]').length).toBe(7);
  });

  it('los días de otros meses van atenuados y sin puntos', async () => {
    const { diaNumero } = await montar();

    const otroMes = diaNumero('30', false);
    expect(otroMes.className).toContain('text-muted-foreground');
    expect(otroMes.querySelectorAll('i').length).toBe(0);
  });

  it('un día con movimientos tiene punto de movimiento y uno con vencimiento, punto de vencimiento', async () => {
    const { diaNumero } = await montar();

    expect(diaNumero('10').querySelector('[data-punto="movimiento"]')).not.toBeNull();
    expect(diaNumero('10').querySelector('[data-punto="vencimiento"]')).toBeNull();
    const cinco = diaNumero('5');
    expect([...cinco.querySelectorAll('i')].map((punto) => punto.getAttribute('data-punto'))).toEqual([
      'movimiento',
      'vencimiento',
    ]);
  });

  it('el botón del día anuncia movimientos y vencimientos', async () => {
    const { diaNumero } = await montar();

    expect(diaNumero('5').getAttribute('aria-label')).toMatch(/1 movimientos, 1 vencimientos$/);
    expect(diaNumero('10').getAttribute('aria-label')).toMatch(/1 movimientos$/);
  });

  it('la leyenda explica los dos tipos de punto', async () => {
    const { raiz } = await montar();

    const leyenda = raiz.querySelector('[data-slot="leyenda-del-calendario"]')?.textContent ?? '';
    expect(leyenda).toContain('Movimientos');
    expect(leyenda).toContain('Vencimientos');
  });

  it('deslizar a la izquierda sobre la rejilla pasa al mes siguiente y a la derecha vuelve', async () => {
    const { raiz, cambios, fachadaDe } = await montarConFachada();
    const rejilla = raiz.querySelector<HTMLElement>('[data-slot="rejilla-del-mes"]')!;
    const gesto = (desde: number, hasta: number, y = 0) => {
      rejilla.dispatchEvent(new MouseEvent('pointerdown', { clientX: desde, clientY: 0, bubbles: true }));
      rejilla.dispatchEvent(new MouseEvent('pointerup', { clientX: hasta, clientY: y, bubbles: true }));
      cambios();
    };

    gesto(300, 200);
    expect(fachadaDe().calendarMonth()).toBe(0);
    gesto(100, 200);
    expect(fachadaDe().calendarMonth()).toBe(11);
    gesto(100, 130);
    expect(fachadaDe().calendarMonth()).toBe(11);
    gesto(300, 200, 150);
    expect(fachadaDe().calendarMonth()).toBe(11);
  });

  it('un día sin movimientos muestra una línea compacta y no la tarjeta alta', async () => {
    const { raiz, cambios, diaNumero } = await montar();

    diaNumero('20').click();
    cambios();

    const linea = raiz.querySelector('[data-slot="dia-del-mes"] [data-slot="dia-sin-movimientos"]');
    expect(linea?.textContent).toContain('Sin movimientos este día');
    expect(raiz.querySelector('[data-slot="dia-del-mes"] fin-empty')).toBeNull();
  });

  it('un día con movimientos usa la fila compacta con icono de movimiento', async () => {
    const { raiz, cambios, diaNumero } = await montar();

    diaNumero('10').click();
    cambios();

    const lista = raiz.querySelector('[data-slot="dia-del-mes"] fin-movimientos-compactos');
    expect(lista?.querySelectorAll('fin-fila-clasificada').length).toBe(1);
    expect(lista?.querySelector('fin-icono-de-movimiento')).not.toBeNull();
    expect(lista?.querySelector('[data-slot="grupo-de-dia"] h4')).toBeNull();
    expect(lista?.textContent).toContain('Mercado del jueves');
  });

  it('la hoja de recurrentes vacía usa el estado vacío con icono', async () => {
    const { raiz, cambios, estable } = await montar();

    raiz.querySelector<HTMLElement>('[data-slot="abrir-recurrentes"]')!.click();
    cambios();
    await estable();
    cambios();

    expect(document.querySelector('[data-slot="recurrentes"] fin-empty')).not.toBeNull();
  });

  it('elegir una vista cierra la hoja', async () => {
    const { component } = await montar();
    component.fachada.hojaDeVista.set(true);
    component.fachada.setCalendarView('week');
    expect(component.fachada.calendarView()).toBe('week');
    expect(component.fachada.hojaDeVista()).toBe(false);
  });

  it('la hoja de vista ofrece chips Hoy y Otra fecha y el selector solo con Otra fecha', async () => {
    const { cambios, estable, component } = await montar();

    component.fachada.hojaDeVista.set(true);
    cambios();
    await estable();
    cambios();

    const chips = () => [...document.querySelectorAll('[data-slot="chips-de-fecha"] fin-chip-filtro')];
    expect(chips().map((chip) => chip.textContent?.trim())).toEqual(['Hoy', 'Otra fecha']);
    expect(chips()[0].querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('fin-date-field')).toBeNull();

    chips()[1].querySelector('button')!.click();
    cambios();

    expect(chips()[1].querySelector('button')?.getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('fin-date-field')).not.toBeNull();
  });
});

async function montarConFachada() {
  const montado = await montar();
  const fachadaDe = () => montado.component.fachada;
  return { ...montado, fachadaDe };
}
