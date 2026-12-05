import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import type { Account, Person } from '@core/state';
import { agendaProxima, quienMeDebe, tarjetasPorPagar, visualesDelResumen } from './resumen-visuales';

const tarjeta = (id: string, dueDay?: number): Account => ({
  id,
  name: id,
  type: 'credit',
  currency: 'COP',
  openingBalance: 0,
  dueDay,
});

const persona = (id: string, owed: number, cambios: Partial<Person> = {}): Person => ({
  id,
  name: id,
  owed,
  owing: 0,
  ...cambios,
});

describe('visuales del resumen', () => {
  it('con todos los permisos habilita los siete', () => {
    const visuales = visualesDelResumen(() => true);
    expect(Object.values(visuales)).toEqual([true, true, true, true, true, true, true]);
  });

  it('las tarjetas por pagar responden al permiso de compromisos', () => {
    expect(visualesDelResumen((permiso) => permiso === P.dashboard.widget.compromisos).tarjetas).toBe(true);
    expect(visualesDelResumen((permiso) => permiso !== P.dashboard.widget.compromisos).tarjetas).toBe(false);
  });

  it('el recuento de movimientos solo no alcanza para la franja de indicadores', () => {
    expect(visualesDelResumen((p) => p === P.dashboard.kpi.recuento).indicadores).toBe(false);
  });

  it('lista las tarjetas con deuda, la más próxima a vencer primero y las sin día de pago al final', () => {
    const cuentas = [tarjeta('sin-dia'), tarjeta('lejana', 28), tarjeta('cercana', 12), tarjeta('al-dia', 11)];
    const deudas: Record<string, number> = { 'sin-dia': 10, lejana: 20, cercana: 30, 'al-dia': 0 };

    const filas = tarjetasPorPagar(cuentas, (cuenta) => deudas[cuenta.id], '2026-10-10');

    expect(filas.map((fila) => fila.cuenta.id)).toEqual(['cercana', 'lejana', 'sin-dia']);
    expect(filas[0]).toMatchObject({ deuda: 30, fecha: '2026-10-12', dias: 2 });
    expect(filas[2]).toMatchObject({ deuda: 10, fecha: null, dias: null });
  });

  it('ordena quién me debe por importe e incluye a quien solo debe en otra moneda', () => {
    const filas = quienMeDebe([
      persona('poco', 100),
      persona('nada', 0),
      persona('mucho', 900),
      persona('dolares', 0, { otherCurrencies: [{ currency: 'USD', owed: 5, owing: 0 }] }),
      persona('yo-debo', 0, { owing: 50 }),
    ]);

    expect(filas.map((fila) => fila.id)).toEqual(['mucho', 'poco', 'dolares']);
  });

  it('arma la agenda desde hoy hasta el horizonte, en orden de fecha', () => {
    const ocurrencia = (id: string, fecha: string) => ({
      recurrence: { id, name: id },
      occurrence: fecha,
      amount: { amount: '1000', currency: 'COP' },
      kind: 1,
    });
    const agenda = agendaProxima({
      ocurrencias: [
        ocurrencia('despues', '2026-10-20'),
        ocurrencia('ayer', '2026-10-09'),
        ocurrencia('hoy', '2026-10-10'),
      ],
      vencimientos: [
        { account: tarjeta('visa'), date: '2026-10-15', days: 5 },
        { account: tarjeta('lejos'), date: '2026-11-15', days: 36 },
      ],
      hoy: '2026-10-10',
      hasta: '2026-10-24',
    });

    expect(agenda.map((entrada) => entrada.fecha)).toEqual(['2026-10-10', '2026-10-15', '2026-10-20']);
    expect(agenda.map((entrada) => entrada.tipo)).toEqual(['recurrente', 'vencimiento', 'recurrente']);
  });
});
