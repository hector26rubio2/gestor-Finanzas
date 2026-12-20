import type { ApiObligation } from '@core/api/obligations.api';
import { describe, expect, it } from 'vitest';
import { puntualidadDeObligaciones } from './puntualidad-de-obligaciones';

type Asiento = NonNullable<ApiObligation['entries']>[number];
const dinero = (monto: number, moneda = 'COP') => ({ amount: String(monto), currency: moneda });
const asiento = (id: string, type: number, date: string, monto: number, extras: Partial<Asiento> = {}): Asiento => ({
  id,
  type,
  date,
  principalDelta: dinero(monto),
  ...extras,
});
const apertura = asiento('apertura', 1, '2026-01-15', 300);
const abono = (id: string, dia: string, monto: number, extras?: Partial<Asiento>) =>
  asiento(id, 4, dia, -monto, { movement: 'mov-' + id, ...extras });
const deuda = (extra: Partial<ApiObligation> = {}): ApiObligation => ({
  id: 'deuda',
  counterparty: { id: 'entidad', name: 'Entidad de prueba' },
  direction: 2,
  currency: 'COP',
  openedOn: '2026-01-15',
  dueOn: null,
  description: 'Obligación ficticia',
  status: 1,
  totalOutstanding: dinero(99_999),
  entries: [apertura],
  interestPolicies: [],
  terms: { product: 1, monthlyRate: 0, termMonths: 3, cardMode: null },
  ...extra,
});
const calcular = (obligaciones: ApiObligation[], alCorte = '2026-04-30', desde = '2026-02-01', hasta = '2026-04-30') =>
  puntualidadDeObligaciones({ obligaciones, desde, hasta, alCorte });

describe('puntualidad histórica por obligación', () => {
  it('usa el abono que completa la cuota, no el primero, y compara con el vencimiento pactado', () => {
    const { filas, grupos } = calcular([
      deuda({
        entries: [
          apertura,
          abono('feb-parcial', '2026-02-10', 40),
          abono('feb-completo', '2026-02-18', 60),
          abono('mar-completo', '2026-03-15', 100),
          abono('abril-parcial', '2026-04-01', 10),
        ],
      }),
    ]);
    expect(filas.map((f) => [f.fechaPactada, f.estado, f.fechaPago, f.diasDeAtraso, f.movimientoId])).toEqual([
      ['2026-02-15', 'tarde', '2026-02-18', 3, 'mov-feb-completo'],
      ['2026-03-15', 'al-dia', '2026-03-15', 0, 'mov-mar-completo'],
      ['2026-04-15', 'pendiente', null, null, null],
    ]);
    expect(grupos).toMatchObject([
      { direccion: 'por-pagar', total: 3, alDia: 1, tarde: 1, pendiente: 1, sinEvidencia: 0 },
    ]);
  });

  it('elige vencimientos por rango, pero usa pagos válidos hasta el corte declarado; nunca agrega fechas futuras', () => {
    const prestamo = deuda({ entries: [apertura, abono('feb', '2026-03-01', 100), abono('mar', '2026-03-30', 100)] });
    expect(calcular([prestamo], '2026-02-25').filas.map((f) => [f.numeroCuota, f.estado])).toEqual([[1, 'pendiente']]);
    expect(calcular([prestamo], '2026-03-20', '2026-02-01', '2026-02-28').filas).toMatchObject([
      { numeroCuota: 1, estado: 'tarde', fechaPago: '2026-03-01', diasDeAtraso: 14 },
    ]);
  });

  it('no adelanta un reverso futuro; después del reverso no da el pago original por bueno', () => {
    const prestamo = deuda({
      entries: [
        apertura,
        abono('pago', '2026-02-15', 100, { reversedBy: 'reverso' }),
        asiento('reverso', 6, '2026-03-01', 100, { reversalOf: 'pago' }),
        abono('nuevo-pago', '2026-03-03', 100),
      ],
    });
    expect(calcular([prestamo], '2026-02-25').filas[0].estado).toBe('al-dia');
    expect(calcular([prestamo], '2026-03-02').filas[0].estado).toBe('pendiente');
    expect(calcular([prestamo], '2026-03-15').filas[0]).toMatchObject({
      estado: 'tarde',
      movimientoId: 'mov-nuevo-pago',
    });
  });

  it('reconstruye un vencimiento único con asientos y separa cobros de pagos al mismo nombre', () => {
    const cobro = deuda({
      id: 'cobro',
      direction: 1,
      terms: null,
      dueOn: '2026-04-15',
      entries: [apertura, abono('uno', '2026-03-15', 100), abono('dos', '2026-04-12', 40, { movement: null })],
    });
    const pago = deuda({
      id: 'cuenta',
      terms: null,
      dueOn: '2026-04-15',
      entries: [apertura, abono('pago', '2026-04-10', 300)],
    });
    const { filas, grupos } = calcular([cobro, pago]);
    expect(filas.find((item) => item.obligacionId === 'cobro')).toMatchObject({
      estado: 'pendiente',
      montoPendienteAlCorte: 160,
      moneda: 'COP',
      direccion: 'por-cobrar',
    });
    expect(filas.find((item) => item.obligacionId === 'cuenta')).toMatchObject({
      estado: 'al-dia',
      fechaPago: '2026-04-10',
      direccion: 'por-pagar',
    });
    expect(grupos).toHaveLength(2);
  });

  it('acepta un asiento pago ligado a la propia obligación aunque no tenga vínculo navegable a Movimientos', () => {
    const cobro = deuda({
      direction: 1,
      terms: null,
      dueOn: '2026-02-15',
      status: 2,
      entries: [apertura, abono('pago', '2026-02-16', 300, { movement: null })],
    });
    expect(calcular([cobro]).filas).toMatchObject([{ estado: 'tarde', fechaPago: '2026-02-16', movimientoId: null }]);
  });

  it('no da un cierre por pagado ni un estado atraso solo por el saldo actual, un reverso huérfano o falta de asientos', () => {
    const { filas } = calcular([
      deuda({ id: 'sin-asientos', entries: undefined }),
      deuda({ id: 'saldada-sin-recibo', status: 2, totalOutstanding: dinero(0) }),
      deuda({
        id: 'reverso-incompleto',
        entries: [apertura, abono('pago', '2026-02-15', 100, { reversedBy: 'falta' })],
      }),
    ]);
    expect(filas).toHaveLength(9);
    expect(filas.every((f) => f.estado === 'sin-evidencia' && f.fechaPago === null)).toBe(true);
  });

  it('no aplica de forma retroactiva las nuevas condiciones de un abono a capital', () => {
    const capital = abono('capital', '2026-03-15', 150);
    const prestamo = deuda({
      entries: [apertura, capital, abono('vigente', '2026-04-14', 150)],
      terms: {
        ...deuda().terms!,
        capitalSchedule: {
          entryId: 'capital',
          appliedOn: '2026-03-15',
          firstPayment: '2026-04-15',
          mode: 1,
          principalAfter: dinero(150),
          plan: {
            remainingPayments: 1,
            regularPayment: dinero(150),
            lastPayment: dinero(150),
            interestTotal: dinero(0),
          },
        },
      },
    });
    expect(calcular([prestamo]).filas).toMatchObject([
      { fechaPactada: '2026-04-15', estado: 'al-dia', movimientoId: 'mov-vigente' },
      { fechaPactada: null, estado: 'sin-evidencia', motivo: 'cronograma-anterior' },
    ]);
  });

  it('en préstamos con interés no toma la mora pagada como parte de la cuota ordinaria', () => {
    const principal = abono('capital', '2026-02-15', 100, { interestDelta: dinero(-10), lateInterestPaid: dinero(10) });
    const condiciones = { ...deuda().terms!, monthlyRate: 0.1 };
    const soloCapital = deuda({ terms: condiciones, entries: [apertura, principal] });
    expect(calcular([soloCapital]).filas[0]).toMatchObject({ estado: 'pendiente', fechaPago: null });

    const complemento = abono('interes', '2026-02-16', 0, { interestDelta: dinero(-40), lateInterestPaid: dinero(5) });
    const completo = deuda({ terms: condiciones, entries: [apertura, principal, complemento] });
    expect(calcular([completo]).filas[0]).toMatchObject({
      estado: 'tarde',
      fechaPago: '2026-02-16',
      movimientoId: 'mov-interes',
      diasDeAtraso: 1,
    });
  });

  it('no certifica una cuota con interés si el asiento que cubre capital carece de desglose', () => {
    const sinDesglose = deuda({
      terms: { ...deuda().terms!, monthlyRate: 0.1 },
      entries: [apertura, abono('capital', '2026-02-15', 100)],
    });
    expect(calcular([sinDesglose]).filas[0]).toMatchObject({
      estado: 'sin-evidencia',
      motivo: 'asientos-insuficientes',
      fechaPago: null,
    });
  });

  it('distingue una obligación sin fecha pactada de una vencida y rechaza días inválidos', () => {
    expect(calcular([deuda({ terms: null, openedOn: '2026-02-02' })]).filas).toMatchObject([
      { fechaPactada: null, estado: 'sin-evidencia', motivo: 'sin-vencimiento' },
    ]);
    expect(calcular([deuda()], '2026-02-31')).toEqual({ filas: [], grupos: [] });
  });
});
