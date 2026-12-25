import type { Account } from '@core/modelo/view-model';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ExchangeRatesApi, type ApiExchangeRate, type ParDeTasa } from '@core/api/exchange-rates.api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import type { DeudaConPersona } from '@features/people/dominio/deudas';
import { PeopleStore } from '@features/people';
import { datosDe } from '@testing/datos-de-prueba';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { DebtPaymentComponent } from './debt-payment';

const DEUDA: DeudaConPersona = {
  id: 'deuda-1',
  personaId: 'p1',
  persona: 'Andrés',
  descripcion: 'Zapatos',
  direccion: 'owing',
  moneda: 'COP',
  valor: 300000,
  producto: null,
  tasaMensual: null,
  cuota: 50000,
  cuotaActual: 3,
  totalCuotas: 6,
  cuotasRestantes: 5,
  pendiente: 200000,
  tarjeta: null,
  pagos: 1,
  abonos: [],
  cronograma: [],
  saldada: false,
  abiertaEl: '2026-08-15',
};

const CUENTAS = [
  { id: 'cop-1', name: 'Ahorros', type: 'savings' as const, currency: 'COP', openingBalance: 250000, isDefault: true },
  { id: 'usd-1', name: 'Dólares', type: 'savings' as const, currency: 'USD', openingBalance: 0 },
];

const PAGO = {
  obligation: { id: 'deuda-1' },
  movement: {
    id: 'mov-pago',
    date: '2026-11-18',
    kind: 6,
    effect: 2,
    flow: 1,
    amount: {
      original: { amount: '50000', currency: 'COP' },
      base: { amount: '50000', currency: 'COP' },
      rate: '1',
      rateAsOf: '2026-11-18',
    },
    links: { account: 'cop-1', obligation: 'deuda-1' },
    linkNames: {},
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    origin: 1,
    description: null,
    createdAt: '2026-11-18T10:00:00Z',
  },
};

function abrir(
  opciones: { cuentas?: Account[]; deuda?: DeudaConPersona; tasa?: (par: ParDeTasa) => ApiExchangeRate } = {},
) {
  const transport = new TransportFalso().responder('POST /api/v1/obligations/deuda-1/payments', { body: PAGO });
  const recargar = vi.fn();
  window.__FINANZAS_CONFIG__ = { apiBaseUrl: 'https://api.prueba.test' };
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: API_TRANSPORT, useValue: transport },
      { provide: PeopleStore, useValue: { deudas: signal([opciones.deuda ?? DEUDA]), recargar } },
      ...(opciones.tasa
        ? [{ provide: ExchangeRatesApi, useValue: { exchangeRate: (par: ParDeTasa) => of(opciones.tasa!(par)) } }]
        : []),
    ],
  });
  const store = TestBed.inject(AppStore);
  sesionDe()
    .conCapacidad(P.movimientos.pagos.crear, ...(opciones.tasa ? [P.sesion.monedas.listar] : []))
    .aplicarEn(store);
  datosDe({ accounts: opciones.cuentas ?? CUENTAS }).aplicarEn(store);
  store.form.set({ kind: 'debt-payment', targetId: 'deuda-1' });
  const fixture = TestBed.createComponent(DebtPaymentComponent);
  fixture.detectChanges();
  return { fixture, store, transport, recargar };
}

const cuerpo = () => document.body;

describe('formulario de abono a una deuda', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('propone la cuota como monto y la cuenta en la moneda de la deuda', async () => {
    const { fixture } = abrir();
    await fixture.whenStable();
    fixture.detectChanges();

    const componente = fixture.componentInstance;
    expect(componente.modelo().amount).toBe(50000);
    expect(componente.modelo().account).toBe('cop-1');
    expect(componente.accountOptions().map((o) => o.value)).toEqual(['cop-1']);
    expect(cuerpo().querySelector('[data-testid="abono-pendiente"]')?.textContent).toMatch(/200[.,]000/);
  });

  it('un crédito con tasa separa los intereses de la cuota y deja corregirlos', async () => {
    const { fixture, transport } = abrir({
      deuda: { ...DEUDA, producto: 1, tasaMensual: 1.5, cuota: 50000, pendiente: 200000 },
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const c = fixture.componentInstance;
    expect(c.modelo().interest).toBe(3000);
    expect(cuerpo().querySelector('[data-testid="abono-interes"]')).not.toBeNull();
    c.modelo.update((m) => ({ ...m, interest: 3200 }));
    await c.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      amount: { amount: '50000', currency: 'COP' },
      principal: { amount: '46800', currency: 'COP' },
      interest: { amount: '3200', currency: 'COP' },
    });
  });

  it.each(['owing', 'owed'] as const)('un préstamo informal con tasa separa los intereses (%s)', async (direccion) => {
    const { fixture, transport } = abrir({ deuda: { ...DEUDA, direccion, producto: 0, tasaMensual: 1.5 } });
    await fixture.whenStable();
    fixture.detectChanges();
    const c = fixture.componentInstance;
    expect(c.modelo().interest).toBe(3000);
    expect(cuerpo().querySelector('[data-testid="abono-interes"]')).not.toBeNull();
    await c.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      principal: { amount: '47000', currency: 'COP' },
      interest: { amount: '3000', currency: 'COP' },
    });
  });

  it('si no se puede calcular la mora, deja registrar la cuota con los intereses del extracto', async () => {
    const { fixture, transport } = abrir({
      deuda: {
        ...DEUDA,
        producto: 1,
        tasaMensual: 1.5,
        cuota: 50000,
        pendiente: 200000,
        cronograma: [{ fecha: '2026-11-01', estado: 'vencido' } as DeudaConPersona['cronograma'][number]],
      },
    });
    await fixture.whenStable();
    const c = fixture.componentInstance;
    transport.responder('POST /api/v1/obligations/deuda-1/payment/preview', {
      error: { status: 400, detail: 'Concilia los cambios de capital.' },
    });
    c.modelo.update((m) => ({ ...m, date: '2026-11-18' }));
    expect(c.pideInteres()).toBe(false);
    await c.save();
    expect(c.pideInteres()).toBe(true);
    c.modelo.update((m) => ({ ...m, interest: 3500 }));
    await c.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      principal: { amount: '46500', currency: 'COP' },
      interest: { amount: '3500', currency: 'COP' },
    });
  });

  it('la última cuota de un crédito con tasa puede cubrir capital e intereses', async () => {
    const { fixture } = abrir({
      deuda: { ...DEUDA, producto: 1, tasaMensual: 1.5, cuota: 101500, pendiente: 100000 },
    });
    await fixture.whenStable();
    const c = fixture.componentInstance;
    expect(c.modelo().amount).toBe(101500);
    expect(c.formulario.amount().valid()).toBe(true);
  });

  it('el abono extranjero exige tasa de la fecha y registra monto, saldo y cuenta en moneda nativa', async () => {
    const { fixture, transport } = abrir({
      deuda: { ...DEUDA, moneda: 'USD', cuota: 50, pendiente: 200, valor: 300 },
      cuentas: [CUENTAS[0], { ...CUENTAS[1], openingBalance: 100 }],
    });
    const c = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
    expect(c.accountOptions().map((o) => o.value)).toEqual(['usd-1']);
    expect(c.saldoDisponibleDeCuenta()).toBe(100);
    expect(c.modelo().amount).toBe(50);
    expect(c.modelo().exchangeRate).toBeNull();
    expect(cuerpo().querySelector('[data-slot="tasa-abono-deuda"]')).not.toBeNull();
    expect(cuerpo().querySelector<HTMLButtonElement>('[data-tour="form-abono-guardar"]')?.disabled).toBe(true);
    await c.save();
    expect(transport.peticiones.filter((p) => p.path.endsWith('/payments'))).toHaveLength(0);

    c.actualizarTasa('4001.123456789123');
    fixture.detectChanges();
    expect(c.tasaValida()).toBe(true);
    expect(c.equivalenteEnBase()).toMatch(/200[.,]056/);
    expect(c.sinFondos()).toBe(false);
    c.modelo.update((m) => ({ ...m, date: '2026-11-18' }));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(c.tasaValida()).toBe(false);
    await c.save();
    expect(transport.peticiones.filter((p) => p.path.endsWith('/payments'))).toHaveLength(0);
    c.actualizarTasa('4000');
    await c.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      amount: { amount: '50', currency: 'USD' },
      account: 'usd-1',
      rate: '4000',
      rateAsOf: '2026-11-18',
      idempotencyKey: expect.any(String),
    });
  });

  it('precarga la cotización real del par, conserva su precisión y permite editarla sin confundir la moneda base', async () => {
    const { fixture, transport } = abrir({
      deuda: { ...DEUDA, moneda: 'USD', cuota: 20, pendiente: 200 },
      cuentas: [{ ...CUENTAS[1], openingBalance: 100 }],
      tasa: (par) => ({ from: par.from, to: par.to, rate: '4012.234567890123', asOf: par.date, source: 'provider' }),
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const c = fixture.componentInstance;
    expect(c.modelo().exchangeRateExact).toBe('4012.234567890123');
    expect(cuerpo().querySelector('[data-testid="estado-de-tasa"]')?.textContent).toContain('USD');
    await c.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      amount: { amount: '20', currency: 'USD' },
      rate: '4012.234567890123',
      rateAsOf: c.modelo().date,
    });
  });

  it('muestra el saldo de la cuenta seleccionada y actualiza el aviso de fondos', async () => {
    const { fixture } = abrir({
      cuentas: [CUENTAS[0], { id: 'cop-2', name: 'Efectivo', type: 'cash', currency: 'COP', openingBalance: 3000 }],
    });
    const componente = fixture.componentInstance;
    await fixture.whenStable();
    fixture.detectChanges();
    expect(componente.saldoDisponibleDeCuenta()).toBe(250000);
    expect(cuerpo().querySelector('[data-testid="abono-saldo-disponible"]')?.textContent).toMatch(/250[.,]000/);
    componente.modelo.update((modelo) => ({ ...modelo, account: 'cop-2' }));
    fixture.detectChanges();
    expect(componente.saldoDisponibleDeCuenta()).toBe(3000);
    expect(componente.sinFondos()).toBe(true);
    expect(cuerpo().querySelector('[data-testid="abono-saldo-disponible"]')?.textContent).toMatch(/3[.,]000/);
  });

  it('requiere una previa vigente antes de guardar un pago vencido', async () => {
    const { fixture, transport } = abrir({
      deuda: {
        ...DEUDA,
        producto: 1,
        tasaMensual: 1.4,
        moraEstimada: 5000,
        cronograma: [
          {
            id: '1',
            fecha: '2026-10-01',
            numeroDeCuota: 1,
            totalDeCuotas: 6,
            tipo: 'cuota-obligacion',
            titulo: 'Crédito ejemplo',
            monto: 50000,
            moneda: 'COP',
            origenId: 'deuda-1',
            cuentaId: null,
            estado: 'vencido',
          },
        ],
      },
    });
    const money = (amount: string) => ({ amount, currency: 'COP' });
    transport.responder('POST /api/v1/obligations/deuda-1/payment/preview', {
      body: {
        lateInterest: money('5000'),
        registeredInterest: money('2000'),
        principal: money('13000'),
        remainingLateInterest: money('0'),
        total: money('20000'),
        acceptedQuote: 'mora-vigente',
      },
    });
    const componente = fixture.componentInstance;
    componente.modelo.update((m) => ({ ...m, date: '2026-11-18', amount: 20000 }));
    await componente.save();
    expect(transport.peticiones.filter((p) => p.path.endsWith('/payments'))).toHaveLength(0);
    expect(componente.previaDePagoVigente()?.lateInterest.amount).toBe('5000');
    componente.modelo.update((m) => ({ ...m, amount: 21000 }));
    expect(componente.previaDePagoVigente()).toBeUndefined();
    componente.modelo.update((m) => ({ ...m, amount: 20000 }));
    await componente.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      amount: money('20000'),
      lateInterestQuote: 'mora-vigente',
      idempotencyKey: expect.any(String),
    });
  });

  it('solo simula plazo o cuota con excedente después de la mora', async () => {
    const { fixture, transport } = abrir({
      deuda: {
        ...DEUDA,
        producto: 1,
        tasaMensual: 1.4,
        moraEstimada: 5000,
        cronograma: [
          {
            id: '1',
            fecha: '2026-10-01',
            numeroDeCuota: 1,
            totalDeCuotas: 6,
            tipo: 'cuota-obligacion',
            titulo: 'Crédito ejemplo',
            monto: 50000,
            moneda: 'COP',
            origenId: 'deuda-1',
            cuentaId: null,
            estado: 'vencido',
          },
        ],
      },
    });
    const componente = fixture.componentInstance;
    const money = (amount: string) => ({ amount, currency: 'COP' });
    const previa = 'POST /api/v1/obligations/deuda-1/payment/preview';
    const base = {
      lateInterest: money('5000'),
      registeredInterest: money('2000'),
      principal: money('48000'),
      remainingLateInterest: money('0'),
      total: money('55000'),
      acceptedQuote: 'pago-al-dia',
      minimumBeforeCapital: money('55000'),
      eligibleCapitalExtra: money('0'),
    };
    transport.responder(previa, { body: base });
    componente.modelo.update((m) => ({ ...m, date: '2026-11-18', amount: 55000 }));
    await componente.save();
    expect(componente.puedeCompararCapital()).toBe(false);
    expect(transport.peticiones.filter((p) => p.path.includes('capital-prepayment'))).toHaveLength(0);
    const plan = {
      remainingPayments: 4,
      regularPayment: money('30000'),
      lastPayment: money('30000'),
      interestTotal: money('0'),
    };
    transport.responder(previa, {
      body: {
        ...base,
        total: money('80000'),
        principal: money('73000'),
        eligibleCapitalExtra: money('25000'),
        acceptedQuote: 'pago-con-excedente',
      },
    });
    transport.responder('POST /api/v1/obligations/deuda-1/capital-prepayment/preview', {
      body: {
        outstandingPrincipal: money('200000'),
        outstandingInterest: money('7000'),
        remainingPrincipal: money('127000'),
        ordinaryPayment: money('55000'),
        extraPrincipal: money('25000'),
        nextPayment: '2026-12-01',
        reduceTerm: plan,
        reducePayment: plan,
      },
    });
    componente.modelo.update((m) => ({ ...m, amount: 80000 }));
    await componente.save();
    await fixture.whenStable();
    expect(componente.puedeCompararCapital()).toBe(true);
    expect(componente.comparacionActual()?.resultado?.extraPrincipal?.amount).toBe('25000');
    expect(transport.peticiones.find((p) => p.path.includes('capital-prepayment'))?.body).toMatchObject({
      includeRegularPayment: true,
      lateInterestQuote: 'pago-con-excedente',
    });
    expect(transport.peticiones.filter((p) => p.path.endsWith('/payments'))).toHaveLength(0);
    componente.modoCapital.set(2);
    await componente.save();
    expect(transport.peticiones.find((p) => p.path.endsWith('/payments'))?.body).toMatchObject({
      lateInterestQuote: 'pago-con-excedente',
      capitalPrepayment: { mode: 2, expectedPrincipal: money('200000'), includeRegularPayment: true },
    });
  });

  it('compara dos alternativas sin guardar y no muestra un resultado de otro monto', async () => {
    const { fixture, store, transport, recargar } = abrir({
      deuda: { ...DEUDA, producto: 1, tasaMensual: 0 },
    });
    const money = (amount: string) => ({ amount, currency: 'COP' });
    transport.responder('POST /api/v1/obligations/deuda-1/capital-prepayment/preview', {
      body: {
        outstandingPrincipal: money('200000'),
        outstandingInterest: money('0'),
        remainingPrincipal: money('100000'),
        ordinaryPayment: money('50000'),
        extraPrincipal: money('50000'),
        nextPayment: '2026-12-20',
        reduceTerm: {
          remainingPayments: 3,
          regularPayment: money('50000'),
          lastPayment: money('50000'),
          interestTotal: money('0'),
        },
        reducePayment: {
          remainingPayments: 5,
          regularPayment: money('30000'),
          lastPayment: money('30000'),
          interestTotal: money('0'),
        },
      },
    });
    await fixture.whenStable();
    const componente = fixture.componentInstance;
    expect(componente.puedeCompararCapital()).toBe(false);
    await componente.compararCapital();
    expect(transport.peticiones).toEqual([]);
    componente.modelo.update((modelo) => ({ ...modelo, amount: 100000 }));
    await componente.compararCapital();
    expect(componente.comparacionActual()?.resultado?.reduceTerm.remainingPayments).toBe(3);
    expect(componente.comparacionActual()?.resultado?.reducePayment.remainingPayments).toBe(5);
    expect(transport.peticiones.map((p) => p.path)).toEqual(['/api/v1/obligations/deuda-1/capital-prepayment/preview']);
    expect(recargar).not.toHaveBeenCalled();
    expect(store.form()).not.toBeNull();
    componente.modelo.update((m) => ({ ...m, amount: 60000 }));
    expect(componente.comparacionActual()).toBeNull();
  });

  it('confirma la modalidad elegida con el capital de la misma previa', async () => {
    const { fixture, transport } = abrir({ deuda: { ...DEUDA, producto: 1, tasaMensual: 0 } });
    const money = (amount: string) => ({ amount, currency: 'COP' });
    const opcion = {
      remainingPayments: 5,
      regularPayment: money('30000'),
      lastPayment: money('30000'),
      interestTotal: money('0'),
    };
    transport.responder('POST /api/v1/obligations/deuda-1/capital-prepayment/preview', {
      body: {
        outstandingPrincipal: money('200000'),
        remainingPrincipal: money('100000'),
        ordinaryPayment: money('50000'),
        extraPrincipal: money('50000'),
        outstandingInterest: money('0'),
        nextPayment: '2026-12-20',
        reducePayment: opcion,
        reduceTerm: opcion,
      },
    });
    await fixture.whenStable();
    const componente = fixture.componentInstance;
    expect(componente.puedeCompararCapital()).toBe(false);
    await componente.compararCapital();
    expect(transport.peticiones).toEqual([]);
    componente.modelo.update((modelo) => ({ ...modelo, amount: 100000 }));
    await componente.compararCapital();
    expect(componente.puedeElegirCapital()).toBe(true);
    fixture.detectChanges();
    const opciones = [...cuerpo().querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].filter(
      (boton) => boton.textContent?.includes('Acortar') || boton.textContent?.includes('Reducir'),
    );
    expect(opciones).toHaveLength(2);
    opciones[0].click();
    fixture.detectChanges();
    expect(componente.modoCapital()).toBe(1);
    expect(opciones[0].getAttribute('aria-pressed')).toBe('true');
    const ordinario = [...cuerpo().querySelectorAll<HTMLButtonElement>('button')].find((boton) =>
      boton.textContent?.includes('abono ordinario'),
    );
    expect(ordinario?.parentElement?.textContent).toContain('Simular');
    ordinario?.click();
    expect(componente.modoCapital()).toBeNull();
    opciones[1].click();
    fixture.detectChanges();
    expect(opciones[1].getAttribute('aria-pressed')).toBe('true');
    await componente.save();

    const pago = transport.peticiones.find((p) => p.path === '/api/v1/obligations/deuda-1/payments');
    expect(pago?.body).toMatchObject({
      amount: money('100000'),
      capitalPrepayment: { mode: 2, expectedPrincipal: money('200000'), includeRegularPayment: true },
      idempotencyKey: expect.any(String),
    });
  });

  it('al guardar registra el abono, recarga las deudas, cierra y avisa', async () => {
    const { fixture, store, transport, recargar } = abrir();
    await fixture.whenStable();

    await fixture.componentInstance.save();

    expect(transport.peticiones.map((p) => `${p.method} ${p.path}`)).toEqual([
      'POST /api/v1/obligations/deuda-1/payments',
    ]);
    expect(transport.peticiones[0].body).toMatchObject({
      amount: { amount: '50000', currency: 'COP' },
      account: 'cop-1',
    });
    expect(recargar).toHaveBeenCalledOnce();
    expect(store.form()).toBeNull();
    expect(store.toast.texto()).toBeTruthy();
  });

  it('reintentar un abono sin respuesta usa la misma clave', async () => {
    const { fixture, transport } = abrir();
    transport.responder('POST /api/v1/obligations/deuda-1/payments', { error: { status: 503 } });
    await fixture.whenStable();

    await fixture.componentInstance.save();
    await fixture.componentInstance.save();

    const claves = transport.peticiones.map((p) => (p.body as { idempotencyKey: string }).idempotencyKey);
    expect(claves).toHaveLength(2);
    expect(claves[0]).toBeTruthy();
    expect(claves[1]).toBe(claves[0]);
  });

  it('un abono mayor a lo pendiente no se envía', async () => {
    const { fixture, transport } = abrir();
    await fixture.whenStable();
    fixture.componentInstance.modelo.update((m) => ({ ...m, amount: 250000 }));
    fixture.componentInstance.formulario.amount().markAsTouched();
    fixture.detectChanges();

    expect(fixture.componentInstance.formulario.amount().errors()[0]?.kind).toBe('amountExceeds');
    expect(transport.peticiones).toEqual([]);
  });

  it('marca el monto y bloquea guardar si efectivo o la cuenta elegida no cubren el abono', async () => {
    const { fixture, store, transport } = abrir({
      deuda: { ...DEUDA, direccion: 'owing' },
      cuentas: [
        { ...CUENTAS[0], openingBalance: 500000 },
        { id: 'cash', name: 'Caja', type: 'cash', currency: 'COP', openingBalance: 1 },
        { id: 'checking', name: 'Corriente', type: 'checking', currency: 'COP', openingBalance: 1 },
      ],
    });
    store.saldosDelServidor.set(
      new Map([
        ['cop-1', 50000],
        ['cash', 10000],
        ['checking', 20000],
      ]),
    );
    const componente = fixture.componentInstance;
    for (const cuenta of ['cash', 'checking']) {
      componente.modelo.update((modelo) => ({ ...modelo, account: cuenta, amount: 50000 }));
      fixture.detectChanges();
      await fixture.whenStable();
      expect(cuerpo().querySelector('[data-tour="form-abono-monto"] [role="alert"]')?.textContent).toContain(
        'La cuenta no posee fondos suficientes',
      );
      expect(cuerpo().querySelector<HTMLButtonElement>('[data-tour="form-abono-guardar"]')?.disabled).toBe(true);
      await componente.save();
      expect(transport.peticiones).toEqual([]);
    }
    componente.modelo.update((modelo) => ({ ...modelo, account: 'cop-1' }));
    fixture.detectChanges();
    expect(componente.sinFondos()).toBe(false);
    expect(componente.errorDeMonto()).toBe('');
  });

  it('sin cuentas en la moneda de la deuda avisa y no deja guardar', async () => {
    const { fixture } = abrir({ cuentas: [CUENTAS[1]] });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(cuerpo().querySelector('[data-testid="abono-sin-cuentas"]')?.textContent).toContain('COP');
    const guardar = cuerpo().querySelector<HTMLButtonElement>('[data-tour="form-abono-guardar"]');
    expect(guardar?.disabled).toBe(true);
  });
});
