import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { HeaderActionsService } from '@shared/header-actions.service';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { Dispositivo, Pantalla, TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { CalendarTabComponent } from './calendar-tab';

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, apaisado = false) {
  const dispositivoActual = signal(dispositivo);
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
      {
        provide: Pantalla,
        useValue: {
          tamano: signal(tamano),
          dispositivo: dispositivoActual,
          orientacion: signal(orientacionDe(tamano, apaisado)),
        },
      },
    ],
  });
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return {
    ...montado,
    dispositivoActual,
    raiz,
    hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null,
  };
}

describe('Calendario por dispositivo', () => {
  it('registra el filtro solo en móvil y lo limpia al cambiar de dispositivo o salir', async () => {
    const { fixture, component, cambios, dispositivoActual } = await montar('compacto', 'movil');
    const cabecera = fixture.debugElement.injector.get(HeaderActionsService);
    expect(cabecera.accionMovil()?.icono).toBe('filter');
    cabecera.accionMovil()?.ejecutar();
    expect(component.fachada.hojaDeVista()).toBe(true);
    dispositivoActual.set('escritorio');
    cambios();
    expect(cabecera.accionMovil()).toBeNull();
    dispositivoActual.set('movil');
    cambios();
    expect(cabecera.accionMovil()?.icono).toBe('filter');
    fixture.destroy();
    expect(cabecera.accionMovil()).toBeNull();
  });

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

  it('tableta horizontal: mes grande con importes a la izquierda y agenda del día persistente a la derecha', async () => {
    const { raiz, hay } = await montar('amplio', 'tableta');

    expect(raiz.querySelector('[data-slot="calendario-tableta"]')?.getAttribute('data-orientacion')).toBe('horizontal');
    expect(hay('calendario-tableta-mes')).toBe(true);
    expect(hay('calendario-mes-compacto')).toBe(false);
    expect(hay('calendario-mes-grande')).toBe(false);
    expect(raiz.querySelectorAll('[data-slot="calendar-day"]').length).toBeGreaterThanOrEqual(35);
    expect(hay('zona-agenda')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);
    expect(raiz.querySelector('[data-slot="columna-lateral"]')?.className).toContain('overflow-y-auto');
    expect(raiz.querySelector('[data-slot="columna-lateral"]')?.className).not.toContain('sticky');
    expect(raiz.querySelectorAll('[data-slot="proximo-dia"]')).toHaveLength(7);
    expect(raiz.querySelector('[role="tablist"]')).not.toBeNull();
    expect(hay('calendario-movil')).toBe(false);
  });

  it('tableta vertical: mes arriba y agenda debajo sin columna lateral', async () => {
    const { raiz, hay } = await montar('medio', 'tableta');

    expect(raiz.querySelector('[data-slot="calendario-tableta"]')?.getAttribute('data-orientacion')).toBe('vertical');
    expect(hay('calendario-tableta-mes')).toBe(true);
    expect(raiz.querySelector('[data-slot="calendario"]')?.className).toContain('grid-cols-[minmax(0,1fr)]');
    expect(raiz.querySelector('[data-slot="zona-agenda"]')?.className).not.toContain('sticky');
    expect(hay('dia-elegido')).toBe(true);
  });

  it('tableta: elegir un día cambia la agenda y no abre el inspector', async () => {
    const { raiz, cambios, store } = await montar('amplio', 'tableta');
    const dia = [...raiz.querySelectorAll<HTMLElement>('[data-slot="calendar-day"]')].find(
      (boton) => boton.getAttribute('aria-pressed') === 'false',
    )!;
    dia.click();
    cambios();

    expect(dia.getAttribute('aria-pressed')).toBe('true');
    expect(store.inspector()).toBeNull();
  });

  it('escritorio: mes grande con importes, obligaciones y recurrentes al lado', async () => {
    const { hay, raiz } = await montar('expandido', 'escritorio');

    expect(hay('calendario-escritorio')).toBe(true);
    expect(hay('calendario-mes-grande')).toBe(true);
    expect(hay('recurrentes')).toBe(true);
    expect(raiz.querySelector('[data-tour="calendario-proximos"]')).not.toBeNull();
    expect(hay('calendario-mes-compacto')).toBe(false);
  });

  it('escritorio: puede plegar Próximos sin desmontar el mes ni la columna lateral', async () => {
    const { raiz, cambios } = await montar('expandido', 'escritorio');
    const cuerpo = raiz.querySelector('[data-slot=cuerpo-del-calendario]');
    const lateral = raiz.querySelector('[data-slot=recurrentes-y-dia]');
    const boton = lateral?.querySelector<HTMLButtonElement>('[aria-controls=calendario-proximos-contenido]');
    const contenido = lateral?.querySelector('#calendario-proximos-contenido');
    expect(boton?.getAttribute('aria-expanded')).toBe('true');
    boton?.click();
    cambios();
    expect(boton?.getAttribute('aria-expanded')).toBe('false');
    expect(contenido?.classList.contains('hidden')).toBe(true);
    expect(raiz.querySelector('[data-slot=cuerpo-del-calendario]')).toBe(cuerpo);
    expect(raiz.querySelector('[data-slot=recurrentes-y-dia]')).toBe(lateral);
    boton?.click();
    cambios();
    expect(boton?.getAttribute('aria-expanded')).toBe('true');
    expect(contenido?.classList.contains('hidden')).toBe(false);
  });

  it('ultra: mes, obligaciones, recurrentes y detalle del día a la vez', async () => {
    const { hay } = await montar('ultra', 'ultra');

    expect(hay('calendario-ultra')).toBe(true);
    expect(hay('calendario-mes-grande')).toBe(true);
    expect(hay('obligaciones')).toBe(true);
    expect(hay('recurrentes-y-dia')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);
  });

  it.each([
    ['expandido', 'escritorio'],
    ['ultra', 'ultra'],
  ] as const)('en %s, año llena el marco del calendario sin desplazar la agenda', async (tamano, dispositivo) => {
    const { component, cambios, raiz, hay } = await montar(tamano, dispositivo);

    const marco = raiz.querySelector('[data-slot="calendario"]');
    const distribucion = marco?.className;
    component.fachada.setCalendarView('year');
    cambios();

    const meses = raiz.querySelectorAll<HTMLButtonElement>('[data-slot="calendar-month"]');
    expect(meses).toHaveLength(12);
    expect(marco?.className).toBe(distribucion);
    expect(raiz.querySelector('[data-slot="cuerpo-del-calendario"]')?.classList.contains('flex')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);

    meses[0].click();
    cambios();

    expect(hay('calendario-mes-grande')).toBe(true);
    expect(hay('dia-elegido')).toBe(true);
  });
});
