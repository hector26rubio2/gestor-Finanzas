import { type Provider, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { P } from '@core/modelo';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { type Dispositivo, Pantalla, type TamanoDePantalla, orientacionDe } from '@ui/pantalla';
import { NotificationsTabComponent } from './notifications-tab';

const avisos = [
  {
    id: 'a',
    kind: 'payment.due',
    title: 'Pago de tarjeta',
    detail: 'Vence mañana',
    readAt: null,
    createdAt: '2026-10-01T10:00:00Z',
  },
  {
    id: 'b',
    kind: 'debt.created',
    title: 'Nueva deuda',
    detail: 'Ana te debe',
    readAt: '2026-10-01T09:05:00Z',
    createdAt: '2026-10-01T09:00:00Z',
  },
];

async function montar(tamano: TamanoDePantalla, dispositivo: Dispositivo, apaisado = false, puedeEditar = true) {
  const montado = pruebaRender(NotificationsTabComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(P.notificaciones.ver, ...(puedeEditar ? [P.notificaciones.editar] : [])),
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
    transport: new TransportFalso().responder(/^GET \/api\/v1\/notifications/, { body: avisos }),
  });
  montado.store.organization.set({ id: 'o1', name: 'Organizacion sintetica' });
  montado.cambios();
  await montado.estable();
  await new Promise((listo) => setTimeout(listo));
  montado.cambios();
  await montado.estable();
  montado.cambios();
  const raiz = montado.fixture.nativeElement as HTMLElement;
  return { ...montado, raiz, hay: (slot: string) => raiz.querySelector(`[data-slot="${slot}"]`) !== null };
}

describe('Notificaciones en tableta', () => {
  it('horizontal: categorías a la izquierda, lista central y lectura persistente', async () => {
    const { hay } = await montar('amplio', 'tableta', true);

    expect(hay('categorias-laterales')).toBe(true);
    expect(hay('notificaciones-lista-agrupada')).toBe(true);
    expect(hay('barra-de-avisos')).toBe(true);
    expect(hay('lectura-persistente')).toBe(true);
    expect(hay('panel-lateral')).toBe(false);
  });

  it('vertical: lista con barra de filtros y lectura solo en panel lateral', async () => {
    const { hay } = await montar('medio', 'tableta');

    expect(hay('categorias-laterales')).toBe(false);
    expect(hay('lectura-persistente')).toBe(false);
    expect(hay('barra-de-avisos')).toBe(true);
    expect(hay('panel-lateral')).toBe(false);
  });
});

describe('Acciones en la lectura de Tableta', () => {
  it('vertical: abre un relacionado ya leído desde Sin leer y mantiene el permiso del lector', async () => {
    const { raiz, cambios, estable, hay } = await montar('medio', 'tableta', false, false);
    raiz.querySelector<HTMLButtonElement>('[data-slot="aviso-tableta"]')!.click();
    cambios();
    await estable();
    cambios();
    const panel = raiz.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')!;
    expect(panel.querySelector('h2')?.textContent).toContain('Pago de tarjeta');
    expect(panel.querySelector('[data-slot="cambiar-lectura"]')).toBeNull();

    panel.querySelector<HTMLButtonElement>('[data-slot="avisos-relacionados"] button')!.click();
    cambios();
    expect(panel.querySelector('h2')?.textContent).toContain('Nueva deuda');
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    cambios();
    expect(hay('panel-lateral')).toBe(false);
  });
});

describe('Notificaciones en Escritorio', () => {
  it('bandeja con filtros arriba y lectura persistente al lado', async () => {
    const { hay } = await montar('expandido', 'escritorio');
    expect(hay('notificaciones-escritorio')).toBe(true);
    expect(hay('notificaciones-vista-compacta')).toBe(true);
    expect(hay('categorias-laterales')).toBe(false);
    expect(hay('barra-de-avisos')).toBe(true);
    expect(hay('bandeja-de-avisos')).toBe(true);
    expect(hay('lectura-persistente')).toBe(true);
  });
});
