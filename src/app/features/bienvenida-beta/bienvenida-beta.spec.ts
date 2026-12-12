import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Dispositivo, Pantalla } from '@ui/pantalla';
import { BienvenidaBetaComponent } from './bienvenida-beta';

function montar(capacidades: string[], dispositivo: Dispositivo = 'escritorio') {
  const montado = pruebaRender(BienvenidaBetaComponent, {
    session: sesionDe().conCapacidad(...capacidades),
    data: datosDe(),
    providers: [
      {
        provide: Pantalla,
        useValue: { tamano: signal('expandido'), dispositivo: signal(dispositivo) },
      },
    ],
  });
  montado.cambios();
  return montado;
}

const aviso = (raiz: HTMLElement) => raiz.querySelector('[data-testid="bienvenida-beta"]');

describe('bienvenida para cuentas de solo lectura', () => {
  beforeEach(() => localStorage.clear());

  it('una cuenta que solo puede ver recibe la bienvenida con lo que puede hacer', () => {
    const { fixture } = montar([P.dashboard.ver, P.movimientos.ver, P.cuentas.ver]);

    const texto = aviso(fixture.nativeElement)?.textContent?.replace(/\s+/g, ' ') ?? '';
    expect(texto).toContain('solo lectura');
    expect(texto).toContain('calendario');
  });

  it('quien puede registrar movimientos no la ve', () => {
    const { fixture } = montar([P.dashboard.ver, P.movimientos.ver, P.movimientos.crear]);

    expect(aviso(fixture.nativeElement)).toBeNull();
  });

  it('quien puede crear cuentas no la ve', () => {
    const { fixture } = montar([P.dashboard.ver, P.cuentas.crear]);

    expect(aviso(fixture.nativeElement)).toBeNull();
  });

  it('al entendido se oculta y no vuelve en la siguiente visita', () => {
    const primera = montar([P.dashboard.ver, P.movimientos.ver]);
    primera.fixture.nativeElement.querySelector('[data-testid="bienvenida-beta-cerrar"]').click();
    primera.cambios();
    expect(aviso(primera.fixture.nativeElement)).toBeNull();

    const segunda = montar([P.dashboard.ver, P.movimientos.ver]);
    expect(aviso(segunda.fixture.nativeElement)).toBeNull();
  });

  describe('en móvil', () => {
    afterEach(() => document.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove()));

    it('sale como hoja inferior con la acción principal fija al pie', async () => {
      const montado = montar([P.dashboard.ver, P.movimientos.ver], 'movil');
      await montado.estable();
      montado.cambios();

      const pie = document.querySelector('[data-slot=hoja-pie]');
      expect(pie?.querySelector('[data-testid=bienvenida-beta-cerrar]')).not.toBeNull();
      expect(document.querySelector('[data-testid=bienvenida-beta]')?.textContent).toContain('solo lectura');
      expect(montado.fixture.nativeElement.querySelector('[data-testid=bienvenida-beta]')).toBeNull();
    });

    it('al pulsar Entendido la hoja se cierra y no vuelve', async () => {
      const montado = montar([P.dashboard.ver, P.movimientos.ver], 'movil');
      await montado.estable();
      montado.cambios();

      document.querySelector<HTMLButtonElement>('[data-testid=bienvenida-beta-cerrar]')!.click();
      montado.cambios();
      await montado.estable();

      expect(document.querySelector('[data-testid=bienvenida-beta]')).toBeNull();
      expect(localStorage.length).toBe(1);
    });

    it('cerrar la hoja con su botón cuenta como entendido', async () => {
      const montado = montar([P.dashboard.ver, P.movimientos.ver], 'movil');
      await montado.estable();
      montado.cambios();

      document.querySelector<HTMLButtonElement>('[data-slot=hoja-cerrar]')!.click();
      montado.cambios();
      await montado.estable();

      expect(localStorage.length).toBe(1);
    });
  });
});
