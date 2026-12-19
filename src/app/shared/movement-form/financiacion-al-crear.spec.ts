import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient } from '@core/api';
import { P } from '@core/modelo';
import { RUNTIME_CONFIG } from '@core/arranque/runtime';
import { AppStore } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { MovementFormComponent } from './movement-form';

async function abrir(tamano: 'compacto' | 'medio' | 'amplio', kind: string, operationType: string) {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({
    ...USUARIO_DE_PRUEBA,
    capabilities: [
      P.movimientos.ver,
      P.movimientos.crear,
      P.movimientos.creditos.crear,
      P.movimientos.prestamos.crear,
      P.personas.deudas.crear,
      P.personas.prestamos.crear,
    ],
  });
  datosDe({
    accounts: [{ id: 'a1', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 }],
  }).aplicarEn(store);
  store.form.set({ kind, operationType });
  const fixture = TestBed.createComponent(MovementFormComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return document.body;
}

describe('formulario de movimiento: financiación al crear', () => {
  beforeEach(() => TestBed.resetTestingModule());

  const casos = [
    ['credit', 'income'],
    ['loan', 'income'],
    ['loan', 'expense'],
  ] as const;

  for (const tamano of ['compacto', 'medio', 'amplio'] as const) {
    for (const [operacion, kind] of casos) {
      it(`${operacion} de ${kind} en ${tamano} muestra tasa mensual y plazo`, async () => {
        const raiz = await abrir(tamano, kind, operacion);
        expect(raiz.querySelector('input[name="monthlyRate"]')).not.toBeNull();
        expect(raiz.querySelector('input[name="termMonths"]')).not.toBeNull();
        expect(raiz.querySelector('input[name="lateMonthlyRate"]')).not.toBeNull();
        expect(!!raiz.querySelector('[name="loanProduct"], [data-tour="form-producto"]')).toBe(operacion === 'credit');
      });
    }
  }
});
