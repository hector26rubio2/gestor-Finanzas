import { ApiAccount, ApiCard, ApiNotification } from '@core/api/api-client';
import { toViewData } from './view-data.mapper';
import { toViewPeople } from './people.mapper';
import { toViewInvestment } from './investments.mapper';
import { tasaAnualDeFraccion } from './accounts.mapper';
import { notificationDetail, notificationTitle, toViewNotification } from './notifications.mapper';
import { cuotaEnCurso, toMovement } from './movements.mapper';
import type { ApiMovement } from '@core/api/ledger.api';
import { CARD_BUCKET } from '@core/api/card-buckets';
import { I18nService } from '@core/i18n';
import { EMPTY_KIND_CATALOG, MovementKind } from '@core/utils/movement-kinds';
import { baseCurrency } from '@core/utils/money';
import { totalDeGastos, totalDeIngresos } from '@core/state/economia';

const cuenta = (cambios: Partial<ApiAccount> = {}): ApiAccount => ({
  id: 'cuenta-1',
  name: 'Nómina',
  kind: 2,
  currency: 'COP',
  institution: null,
  lastFour: null,
  isDefault: false,
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  ...cambios,
});

const tarjeta = (cambios: Partial<ApiCard> = {}): ApiCard => ({
  id: 'tarjeta-1',
  name: 'Visa Oro',
  currency: 'COP',
  creditLimit: { amount: '5000000', currency: 'COP' },
  cycle: { statementDay: 20, paymentDueDay: 5 },
  terms: null,
  issuer: null,
  lastFour: '1234',
  isActive: true,
  createdAt: '2026-01-01T00:00:00Z',
  ...cambios,
});

describe('cuentas y tarjetas en las vistas', () => {
  it('la nómina es corriente y la tarjeta de crédito es crédito', () => {
    const datos = toViewData({ accounts: [cuenta()], cards: [tarjeta()], people: [], investments: [] }, []);
    expect(datos.accounts.map((cuenta) => cuenta.type)).toEqual(['checking', 'credit']);
  });

  it('las cuentas y tarjetas inactivas dejan de mostrarse al recargar', () => {
    const datos = toViewData(
      {
        accounts: [cuenta({ id: 'activa', isActive: true }), cuenta({ id: 'inactiva', isActive: false })],
        cards: [tarjeta({ id: 'tarjeta-activa' }), tarjeta({ id: 'tarjeta-inactiva', isActive: false })],
        people: [],
        investments: [],
      },
      [],
    );
    expect(datos.accounts.map((cuenta) => cuenta.id)).toEqual(['activa', 'tarjeta-activa']);
  });
});

function notificacion(payloadJson: string): ApiNotification {
  return { id: 'n1', kind: 'aviso', title: 'Aviso', payloadJson, readAt: null, createdAt: '2026-01-01' };
}

const notificationsI18n = {
  t: (key: string, params?: Record<string, string | number>) => {
    const messages: Record<string, string> = {
      'notifications.kind.organization.updated.title': 'Organization updated',
      'notifications.kind.organization.updated.detail': 'Added to {organization}',
      'notifications.kind.roles.updated.title': 'Roles updated',
      'notifications.kind.roles.updated.detail': 'Roles: {roles}',
      'notifications.kind.roles.updated.removed': 'Roles removed',
    };
    return (messages[key] ?? key).replace(/\{(\w+)\}/g, (_match, name: string) =>
      String(params?.[name] ?? `{${name}}`),
    );
  },
} as unknown as I18nService;

describe('mappers por dominio', () => {
  it('tasaAnualDeFraccion distingue tasa ausente de tasa cero', () => {
    expect(tasaAnualDeFraccion(null)).toBeUndefined();
    expect(tasaAnualDeFraccion('0')).toBe(0);
    expect(tasaAnualDeFraccion('0.285')).toBe(28.5);
    expect(tasaAnualDeFraccion('no-numero')).toBeUndefined();
  });

  it('notificationDetail usa detail, luego description y cae al tipo', () => {
    expect(notificationDetail(notificationsI18n, notificacion('{"detail":"Pago recibido"}'))).toBe('Pago recibido');
    expect(notificationDetail(notificationsI18n, notificacion('{"description":"Corte"}'))).toBe('Corte');
    expect(notificationDetail(notificationsI18n, notificacion('no es json'))).toBe('aviso');
  });

  it('localiza tipos estables y conserva nombres recibidos como parámetros', () => {
    const organization = withKind(notificacion('{"organizationName":"Ahorro"}'), 'organization.updated');
    const roles = withKind(notificacion('{"roleNames":["Ahorro","Lectura"],"removed":false}'), 'roles.updated');
    const removed = withKind(notificacion('{"roleNames":[],"removed":true}'), 'roles.updated');

    expect(notificationTitle(notificationsI18n, organization)).toBe('Organization updated');
    expect(notificationDetail(notificationsI18n, organization)).toBe('Added to Ahorro');
    expect(toViewNotification(notificationsI18n, roles).detail).toBe('Roles: Ahorro, Lectura');
    expect(notificationDetail(notificationsI18n, removed)).toBe('Roles removed');
  });

  it('toViewPeople conserva el correo para no borrarlo al editar', () => {
    expect(toViewPeople([{ id: 'p1', displayName: 'Laura', email: 'laura@ejemplo.test' }])[0].email).toBe(
      'laura@ejemplo.test',
    );
    expect(toViewPeople([{ id: 'p2', displayName: 'Leo', email: null }])[0].email).toBeUndefined();
  });

  it('toViewPeople conserva la relación guardada en la API', () => {
    expect(toViewPeople([{ id: 'p1', displayName: 'Laura', kind: 1, relationship: 'Familia' }])[0]).toMatchObject({
      name: 'Laura',
      relationship: 'Familia',
    });
    expect(toViewPeople([{ id: 'p2', displayName: 'Banco', kind: 2 }])[0].relationship).toBeUndefined();
  });

  it('toViewData deja fuera cuentas y tarjetas desactivadas', () => {
    const cuenta = (id: string, isActive: boolean) =>
      ({ id, name: id, kind: 3, currency: 'COP', isActive }) as unknown as ApiAccount;
    const tarjeta = (id: string, isActive: boolean) =>
      ({ ...cuenta(id, isActive), terms: {}, cycle: {}, creditLimit: { amount: '1', currency: 'COP' } }) as never;

    const vista = toViewData(
      {
        accounts: [cuenta('activa', true), cuenta('inactiva', false)],
        cards: [tarjeta('visa', true), tarjeta('vieja', false)],
        people: [],
        investments: [],
      },
      [],
    );

    expect(vista.accounts.map((a) => a.id)).toEqual(['activa', 'visa']);
  });

  it('cuotaEnCurso avanza por mes y no pasa del total', () => {
    expect(cuotaEnCurso('2026-01-15', 6, '2026-01-20')).toBe(1);
    expect(cuotaEnCurso('2026-01-15', 6, '2026-03-01')).toBe(3);
    expect(cuotaEnCurso('2025-01-15', 6, '2026-03-01')).toBe(6);
  });
});

describe('toViewInvestment', () => {
  const base = {
    id: 'i1',
    name: 'ETF',
    instrumentType: 'Fondo',
    currency: 'USD',
    risk: 3,
    symbol: 'VOO',
    institution: 'Broker',
    quantity: '2.5',
    costBasis: { amount: '1000.00', currency: 'USD' },
    netContributions: { amount: '900.00', currency: 'USD' },
    marketValue: { amount: '1200.00', currency: 'USD' },
    unrealizedGain: { amount: '200.00', currency: 'USD' },
    latestValuation: {
      id: 'v1',
      date: '2026-10-01',
      value: { amount: '1200.00', currency: 'USD' },
      source: 3,
      reference: null,
    },
    isActive: true,
    asOf: '2026-10-29',
    createdAt: '2026-01-01T00:00:00Z',
  };

  it('usa costo y valor reales, riesgo en texto y datos del instrumento', () => {
    expect(toViewInvestment(base)).toMatchObject({
      id: 'i1',
      type: 'Fondo',
      cost: 1000,
      value: 1200,
      netContributions: 900,
      risk: 'Alto',
      institution: 'Broker',
      symbol: 'VOO',
      units: 2.5,
      valuedAt: '2026-10-01',
      sinValoracion: false,
      currency: 'USD',
    });
  });

  it('sin valor de mercado muestra el costo y marca sin valoración', () => {
    const vista = toViewInvestment({ ...base, marketValue: null, unrealizedGain: null, latestValuation: null });
    expect(vista.value).toBe(1000);
    expect(vista.sinValoracion).toBe(true);
    expect(vista.valuedAt).toBeUndefined();
  });

  it('traduce el riesgo 1 y 2', () => {
    expect(toViewInvestment({ ...base, risk: 1 }).risk).toBe('Bajo');
    expect(toViewInvestment({ ...base, risk: 2 }).risk).toBe('Medio');
  });
});

function withKind(notification: ApiNotification, kind: string): ApiNotification {
  return { ...notification, kind };
}

describe('concepto de los cargos de tarjeta', () => {
  const cargo = (kind: number, cardBucket?: number): ApiMovement => ({
    id: 'c1',
    date: '2026-09-25',
    kind,
    effect: 2,
    flow: 2,
    amount: {
      original: { amount: '25000', currency: 'COP' },
      base: { amount: '25000', currency: 'COP' },
      rate: '1',
      rateAsOf: '2026-09-25',
    },
    links: { card: 'tarjeta-1' },
    linkNames: {},
    origin: 0,
    description: 'Cargo',
    createdAt: '2026-09-25T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...(cardBucket ? { cardBucket } : {}),
  });
  const i18n = { t: (clave: string) => clave } as unknown as I18nService;

  it('la cuota de manejo y los intereses van a comisiones', () => {
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, cargo(MovementKind.cardFee)).cardBucket).toBe(CARD_BUCKET.fees);
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, cargo(MovementKind.cardInterest)).cardBucket).toBe(CARD_BUCKET.fees);
  });

  it('una compra de cartera conserva concepto, clase y neutralidad económica', () => {
    const mov = toMovement(i18n, EMPTY_KIND_CATALOG, {
      ...cargo(MovementKind.cardBalanceTransfer, CARD_BUCKET.balanceTransfer),
      effect: 0,
      installments: 6,
      purchaseApr: 0,
    });
    expect(mov).toMatchObject({
      tipoApi: 25,
      effect: 'neutral',
      movementSubtype: 'balanceTransfer',
      kind: 'expense',
      cardBucket: CARD_BUCKET.balanceTransfer,
      installmentTotal: 6,
      purchaseApr: 0,
    });
  });

  it('una compra conserva el tipo que eligió la persona', () => {
    const compra = toMovement(
      i18n,
      EMPTY_KIND_CATALOG,
      cargo(MovementKind.cardPurchase, CARD_BUCKET.zeroRatePurchases),
    );
    expect(compra.cardBucket).toBe(CARD_BUCKET.zeroRatePurchases);
  });
});

describe('reversos y efecto económico', () => {
  const gasto = (cambios: Partial<ApiMovement> = {}): ApiMovement => ({
    id: 'g1',
    date: '2026-09-25',
    kind: MovementKind.expense,
    effect: 2,
    flow: 2,
    amount: {
      original: { amount: '100000', currency: 'COP' },
      base: { amount: '100000', currency: 'COP' },
      rate: '1',
      rateAsOf: '2026-09-25',
    },
    links: { account: 'cuenta-1' },
    linkNames: {},
    origin: 0,
    description: 'Mercado',
    createdAt: '2026-09-25T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...cambios,
  });
  const i18n = { t: (clave: string) => clave } as unknown as I18nService;

  it('el reverso invierte el signo para que el gasto y su reverso sumen cero', () => {
    const original = toMovement(i18n, EMPTY_KIND_CATALOG, gasto({ reversedBy: 'g2' }));
    const reverso = toMovement(i18n, EMPTY_KIND_CATALOG, gasto({ id: 'g2', reversalOf: 'g1' }));
    expect(original.amount).toBe(-100000);
    expect(reverso.amount).toBe(100000);
    expect(totalDeGastos([original, reverso])).toBe(0);
  });

  it('el efecto viene del API y define gasto e ingreso', () => {
    const transferencia = toMovement(i18n, EMPTY_KIND_CATALOG, gasto({ effect: 0, kind: MovementKind.transferOut }));
    const ingreso = toMovement(i18n, EMPTY_KIND_CATALOG, gasto({ effect: 1, flow: 1, kind: MovementKind.income }));
    expect(transferencia.effect).toBe('neutral');
    expect(totalDeGastos([transferencia])).toBe(0);
    expect(totalDeIngresos([ingreso])).toBe(100000);
  });
});

describe('desglose del pago de tarjeta', () => {
  const i18n = { t: (clave: string) => clave } as unknown as I18nService;
  const pago = (allocation?: ApiMovement['allocation']): ApiMovement => ({
    id: 'p1',
    date: '2026-09-25',
    kind: MovementKind.cardPayment,
    effect: 3,
    flow: 1,
    amount: {
      original: { amount: '100000', currency: 'COP' },
      base: { amount: '100000', currency: 'COP' },
      rate: '1',
      rateAsOf: '2026-09-25',
    },
    links: { card: 'tarjeta-1' },
    linkNames: {},
    origin: 0,
    description: 'Abono',
    createdAt: '2026-09-25T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
    ...(allocation === undefined ? {} : { allocation }),
  });

  it('el movimiento trae cada parte con su concepto y su monto', () => {
    const movimiento = toMovement(
      i18n,
      EMPTY_KIND_CATALOG,
      pago([
        { bucket: 2, amount: { amount: '20000', currency: 'COP' } },
        { bucket: 5, amount: { amount: '80000', currency: 'COP' } },
      ]),
    );

    expect(movimiento.desglose).toEqual([
      { concepto: 2, monto: 20_000 },
      { concepto: 5, monto: 80_000 },
    ]);
  });

  it('sin desglose, o con uno vacío, el movimiento no lo trae', () => {
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, pago()).desglose).toBeUndefined();
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, pago([])).desglose).toBeUndefined();
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, pago(null)).desglose).toBeUndefined();
  });
});

describe('moneda original del movimiento', () => {
  const compra = (moneda: string): ApiMovement => ({
    id: 'c9',
    date: '2026-09-25',
    kind: MovementKind.expense,
    effect: 2,
    flow: 2,
    amount: {
      original: { amount: '10', currency: moneda },
      base: { amount: '45000', currency: 'COP' },
      rate: '4500',
      rateAsOf: '2026-09-25',
    },
    links: { account: 'cuenta-1' },
    linkNames: {},
    origin: 0,
    description: 'Compra',
    createdAt: '2026-09-25T12:00:00Z',
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  });
  const i18n = { t: (clave: string) => clave } as unknown as I18nService;

  it('conserva monedas distintas de COP y USD en vez de convertirlas a COP', () => {
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, compra('EUR')).originalCurrency).toBe('EUR');
    expect(toMovement(i18n, EMPTY_KIND_CATALOG, compra('usd')).originalCurrency).toBe('USD');
  });

  it('sin moneda original usa la moneda base de la sesión', () => {
    baseCurrency.set('USD');
    try {
      expect(toMovement(i18n, EMPTY_KIND_CATALOG, compra('')).originalCurrency).toBe('USD');
    } finally {
      baseCurrency.set('COP');
    }
  });
});
