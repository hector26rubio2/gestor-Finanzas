import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceApiClient, ObligationsApi, PeopleApi, type ApiObligation } from '@core/api';
import { P, RUNTIME_CONFIG } from '@core/session';
import { AppStore, type Movement } from '@core/state';
import { datosDe } from '@testing/datos-de-prueba';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { USUARIO_DE_PRUEBA } from '@testing/usuario-de-prueba';
import { MovementFormComponent } from './movement-form';

const obligacion = {
  id: 'o1',
  counterparty: { id: 'p1', name: 'Bancolombia' },
  direction: 2,
  currency: 'COP',
  openedOn: '2026-12-09',
  dueOn: null,
  description: null,
  status: 1,
  totalOutstanding: { amount: '1000000', currency: 'COP' },
  interestPolicies: [],
  entries: [{ type: 1, date: '2026-12-09', principalDelta: { amount: '1000000', currency: 'COP' } }],
  terms: { product: 1, monthlyRate: 0.02, termMonths: 24, cardMode: null },
} as unknown as ApiObligation;

const credito: Movement = {
  id: 'm1',
  date: '2026-12-09',
  description: 'Crédito',
  accountId: 'a1',
  category: '',
  kind: 'income',
  amount: 1_000_000,
  status: 'confirmed',
  person: 'Bancolombia',
  loanRole: 'borrowed',
  obligationId: 'o1',
};

async function editar(tamano: 'compacto' | 'medio' | 'amplio') {
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'http://api.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      pantallaDe(tamano),
      { provide: RUNTIME_CONFIG, useValue: { apiBaseUrl: 'http://api.test' } },
      { provide: FinanceApiClient, useValue: { dashboard: vi.fn(() => of(null)) } },
      { provide: PeopleApi, useValue: { debts: () => of([]) } },
      { provide: ObligationsApi, useValue: { obligations: () => of([obligacion]) } },
    ],
  });
  const store = TestBed.inject(AppStore);
  store.user.set({
    ...USUARIO_DE_PRUEBA,
    capabilities: [
      P.movimientos.ver,
      P.movimientos.crear,
      P.movimientos.creditos.crear,
      P.personas.obligaciones.listar,
    ],
  });
  store.remoteState.set('ready');
  store.organization.set({ id: 'org-1' } as ReturnType<typeof store.organization>);
  datosDe({
    accounts: [{ id: 'a1', name: 'Ahorros', type: 'savings', currency: 'COP', openingBalance: 0 }],
    movements: [credito],
  }).aplicarEn(store);
  store.form.set({ kind: 'income', movement: credito });
  const fixture = TestBed.createComponent(MovementFormComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  await vi.waitFor(() => expect(fixture.componentInstance.model.termMonths).toBe(24));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { componente: fixture.componentInstance, raiz: document.body };
}

describe('formulario de movimiento: condiciones al editar un crédito', () => {
  beforeEach(() => TestBed.resetTestingModule());

  for (const tamano of ['compacto', 'medio', 'amplio'] as const) {
    it(`en ${tamano} carga producto, tasa mensual, plazo y cuota actual de la obligación`, async () => {
      const { componente, raiz } = await editar(tamano);
      expect(componente.model.operationType).toBe('credit');
      expect(componente.model.loanProduct).toBe('personal');
      expect(componente.model.monthlyRate).toBe(2);
      expect(componente.model.termMonths).toBe(24);
      expect(raiz.querySelector<HTMLInputElement>('input[name="monthlyRate"]')?.value).toBe('2');
      expect(raiz.querySelector<HTMLInputElement>('input[name="termMonths"]')?.value).toBe('24');
      expect(raiz.querySelector('[data-slot="cuota-actual"]')?.textContent).toContain('1 de 24');
    });
  }

  it('las condiciones quedan de solo lectura porque la API no las actualiza', async () => {
    const { raiz } = await editar('amplio');
    expect(raiz.querySelector<HTMLInputElement>('input[name="monthlyRate"]')?.disabled).toBe(true);
    expect(raiz.querySelector<HTMLInputElement>('input[name="termMonths"]')?.disabled).toBe(true);
  });
});
