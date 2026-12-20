import { Component, signal, type Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { P } from '@core/modelo';
import type { Account } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { Pantalla } from '@ui/pantalla';
import { describe, expect, it } from 'vitest';
import { ReportsFachada } from '../../reports.fachada';
import { PosicionDeReportesComponent } from './posicion-de-reportes';

@Component({
  imports: [PosicionDeReportesComponent],
  providers: [ReportsFachada],
  template: '<fin-posicion-de-reportes />',
})
class EntradaDePrueba {}

const banco: Account = {
  id: 'banco',
  name: 'Cuenta de ejemplo',
  type: 'checking',
  currency: 'COP',
  openingBalance: 2500,
};
const tarjeta: Account = {
  id: 'visa',
  name: 'Visa ficticia',
  type: 'credit',
  currency: 'COP',
  openingBalance: 0,
  limit: 1000,
};
const permisos = [P.reportes.deuda.ver, P.reportes.patrimonio.ver, P.cuentas.ver];

function montar(cuentas = [banco, tarjeta], capacidades = permisos, saldosConfirmados = true) {
  const resultado = pruebaRender(EntradaDePrueba, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(P.reportes.ver, ...capacidades),
    data: datosDe({
      accounts: cuentas,
      movements: [],
      investments: [
        {
          id: 'inversion-ficticia',
          name: 'CDT ficticio',
          type: 'cdt',
          currency: 'COP',
          cost: 450,
          value: 500,
          netContributions: 450,
          sinValoracion: false,
        },
      ],
    }),
    providers: [
      provideRouter([]) as unknown as Provider,
      {
        provide: Pantalla,
        useValue: { tamano: signal('expandido'), dispositivo: signal('ultra'), orientacion: signal('horizontal') },
      },
    ],
  });
  resultado.store.saldosDelServidor.set(
    new Map([
      ['banco', 2500],
      ['visa', -200],
      ['usd', 300],
    ]),
  );
  resultado.store.saldosNoConfirmados.set(!saldosConfirmados);
  resultado.cambios();
  const raiz = resultado.fixture.nativeElement as HTMLElement;
  return { ...resultado, raiz, slot: (s: string) => raiz.querySelector(`[data-slot="${s}"]`) };
}

describe('Deuda y patrimonio en Reportes', () => {
  it('muestra fecha actual, deuda, cupo, porcentaje y patrimonio neto sin tratarlo como un histórico', () => {
    const { fixture, raiz, slot, store, cambios } = montar();
    expect(slot('posicion-fecha')?.textContent).toContain(store.hoy().slice(0, 4));
    expect(slot('posicion-deuda-total')?.textContent).toContain(store.money(200));
    expect(slot('posicion-patrimonio-neto')?.textContent).toContain(store.money(2800));
    const fila = raiz.querySelector('[data-tarjeta="visa"]');
    expect(fila?.textContent).toContain('Visa ficticia');
    expect(fila?.textContent).toContain(store.money(1000));
    expect(fila?.textContent).toMatch(/20\s?%/);
    fixture.debugElement.injector.get(ReportsFachada).reportPeriod.set('3');
    cambios();
    expect(slot('posicion-patrimonio-neto')?.textContent).toContain(store.money(2800));
  });

  it('muestra solo el alcance permitido; la deuda agregada no da acceso al nombre de ninguna tarjeta', () => {
    const { raiz, slot, store } = montar([banco, tarjeta], [P.reportes.deuda.ver]);
    expect(slot('posicion-deuda-total')?.textContent).toContain(store.money(200));
    expect(slot('posicion-patrimonio')).toBeNull();
    expect(raiz.querySelector('fin-reporte[clave="deuda"]')).toBeNull();
    expect(raiz.textContent).not.toContain('Visa ficticia');
  });

  it('con monedas diferentes no muestra un patrimonio neto falso; conserva el subtotal de moneda base', () => {
    const { slot, store } = montar([banco, tarjeta, { ...banco, id: 'usd', currency: 'USD' }]);
    expect(slot('posicion-patrimonio-neto')?.textContent?.trim()).not.toContain(store.money(3100));
    expect(slot('posicion-subtotal')?.textContent).toContain(store.money(2500));
    expect(slot('posicion-deuda-total')?.textContent).toContain(store.money(200));
  });

  it('no muestra como confirmados saldos pendientes de cargar', () => {
    const { raiz, slot, store } = montar([banco, tarjeta], permisos, false);
    expect(slot('saldo-no-confirmado')).not.toBeNull();
    expect(slot('posicion-deuda-total')?.textContent).not.toContain(store.money(200));
    expect(slot('posicion-patrimonio-neto')?.textContent).not.toContain(store.money(2800));
    expect(raiz.querySelector('[data-tarjeta="visa"]')?.textContent).toContain(store.money(1000));
  });
});
