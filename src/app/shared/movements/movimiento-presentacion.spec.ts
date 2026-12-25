import { describe, expect, it } from 'vitest';
import { movimiento } from '../../testing/montaje-de-movimientos';
import {
  claseDeMovimiento,
  estadoDeMovimiento,
  signoVisibleDeMovimiento,
  colorDeImporte,
  netoDelDia,
  presentarFilaDeMovimiento,
  tipoDeMovimiento,
  presentacionDeClase,
  subtituloDeMovimiento,
} from './movimiento-presentacion';

describe('presentación de movimientos', () => {
  it('clasifica por tipo y da un ícono distinto a cada clase', () => {
    const clases = [
      claseDeMovimiento(movimiento('a', { kind: 'income', amount: 10 })),
      claseDeMovimiento(movimiento('b', {})),
      claseDeMovimiento(movimiento('c', { movementSubtype: 'transfer' })),
      claseDeMovimiento(movimiento('d', { kind: 'payment' })),
      claseDeMovimiento(movimiento('e', { loanRole: 'lent' })),
    ];
    expect(clases).toEqual(['ingreso', 'gasto', 'transferencia', 'pago', 'prestamo']);
    expect(new Set(clases.map((clase) => presentacionDeClase(clase).icono)).size).toBe(5);
  });

  it('el subtítulo une categoría y cuenta y omite la categoría desconocida', () => {
    const base = movimiento('a', { person: 'Ana' });
    expect(subtituloDeMovimiento(base, 'Nequi', true)).toBe('Mercado · Nequi · Ana');
    expect(subtituloDeMovimiento({ ...base, category: 'Sin categoría' }, 'Nequi', false)).toBe('Nequi · Ana');
  });

  it('el neto del día suma ingresos, resta gastos e ignora neutros', () => {
    const dia = [
      movimiento('a', { kind: 'income', amount: 500 }),
      movimiento('b', { amount: -200 }),
      movimiento('c', { movementSubtype: 'transfer', amount: -900 }),
    ];
    expect(netoDelDia(dia)).toBe(300);
  });

  it('un movimiento positivo sin efecto de entrada cuenta como ingreso y solo la transferencia es neutra', () => {
    const positivo = movimiento('a', { kind: 'payment', amount: 20000 });
    expect(tipoDeMovimiento(positivo)).toBe('ingreso');
    expect(tipoDeMovimiento(movimiento('b', { movementSubtype: 'transfer', amount: 20000 }))).toBe('neutro');
    expect(netoDelDia([positivo, movimiento('c', { kind: 'payment', amount: 15000 })])).toBe(35000);
  });
});

describe('fila de movimiento', () => {
  it('un gasto y su reverso tienen signo opuesto y estados distintos', () => {
    const original = movimiento('a', { amount: -100, anulado: true });
    const reverso = movimiento('r', { amount: 100, anulado: true, esReverso: true });
    expect([estadoDeMovimiento(original), estadoDeMovimiento(reverso)]).toEqual(['reversed', 'reversal']);
    expect([signoVisibleDeMovimiento(original), signoVisibleDeMovimiento(reverso)]).toEqual(['−', '+']);
    expect(tipoDeMovimiento(reverso)).toBe('ingreso');
    expect(netoDelDia([original, reverso])).toBe(0);
  });
  it('un movimiento anulado no cambia el neto del día aunque su reverso sea de otro día', () => {
    const venta = movimiento('v', { kind: 'income', amount: 500 });
    const ingresoAnulado = movimiento('i', { kind: 'income', amount: 300, anulado: true });
    const reversoDeOtroDia = movimiento('r', { kind: 'income', amount: -80, anulado: true, esReverso: true });
    expect(netoDelDia([venta, ingresoAnulado, reversoDeOtroDia])).toBe(500);
  });
  it('el neto del día solo cuenta la parte propia de una compra compartida', () => {
    const compra = movimiento('a', { amount: -2000, effect: 'expense', parteAjena: 1200 });
    const reverso = movimiento('r', { amount: 2000, effect: 'expense', esReverso: true, parteAjena: 1200 });
    expect(netoDelDia([compra])).toBe(-800);
    expect(netoDelDia([compra, reverso])).toBe(0);
  });
  it('presenta una corrección entrante de gasto por su flujo y no por su efecto original', () => {
    const correccion = movimiento('c', { amount: 32345, effect: 'expense' });
    const reversoIngreso = movimiento('r', { amount: -32345, effect: 'income', esReverso: true });
    for (const importeSegun of ['listado', 'economia'] as const) {
      expect(presentarFilaDeMovimiento(correccion, { formatearImporte: String, importeSegun })).toMatchObject({
        tipo: 'ingreso',
        efecto: 'credit',
        importe: '32345',
      });
      expect(presentarFilaDeMovimiento(reversoIngreso, { formatearImporte: String, importeSegun })).toMatchObject({
        tipo: 'gasto',
        efecto: 'debit',
        importe: '32345',
      });
    }
  });

  it('un cargo de tarjeta prestada no se expresa como ingreso ni salida de efectivo', () => {
    const cargo = movimiento('c', { loanRole: 'charge', effect: 'neutral', sinFlujo: true, amount: 100 });
    expect(presentarFilaDeMovimiento(cargo, { formatearImporte: String })).toMatchObject({
      tipo: 'neutro',
      flujo: 'ninguno',
      efecto: 'neutral',
      clase: 'prestamo',
    });
    expect(signoVisibleDeMovimiento(cargo)).toBe('');
    expect(netoDelDia([cargo])).toBe(0);
  });
  it.each([
    ['gasto', movimiento('a', {}), 'gasto', 'gasto', 'debit'],
    ['ingreso', movimiento('a', { kind: 'income', amount: 200 }), 'ingreso', 'ingreso', 'credit'],
    ['transferencia', movimiento('a', { movementSubtype: 'transfer', amount: 200 }), 'neutro', 'neutro', 'credit'],
    ['pago entrante', movimiento('a', { kind: 'payment', amount: 200 }), 'ingreso', 'neutro', 'credit'],
    ['pendiente', movimiento('a', { status: 'pending' }), 'gasto', 'gasto', 'pending'],
  ] as const)('preserva signo y etiqueta para %s', (_caso, dato, tipoListado, tipoEconomico, efecto) => {
    const listado = presentarFilaDeMovimiento(dato, { formatearImporte: String });
    const cuenta = presentarFilaDeMovimiento(dato, { formatearImporte: String, importeSegun: 'economia' });
    expect(listado.tipo).toBe(tipoListado);
    expect(cuenta.tipo).toBe(tipoEconomico);
    expect(listado.efecto).toBe(efecto);
    expect(cuenta.efecto).toBe(efecto);
    expect(listado.importe).toBe(String(Math.abs(dato.amount)));
  });

  it('usa la misma descriptiva de categoría y cuenta sin introducir categorías inexistentes', () => {
    const dato = movimiento('a', { person: 'Ana' });
    expect(
      presentarFilaDeMovimiento(dato, {
        cuenta: 'Caja',
        categoria: { icon: 'shopping', color: '#112233' },
        formatearImporte: String,
      }),
    ).toMatchObject({
      subtitulo: 'Mercado · Caja · Ana',
      categoriaConocida: true,
      icono: 'shopping',
      color: '#112233',
    });
    expect(presentarFilaDeMovimiento(dato, { cuenta: 'Caja', formatearImporte: String })).toMatchObject({
      subtitulo: 'Caja · Ana',
      categoriaConocida: false,
      icono: 'tag',
      color: null,
    });
  });
});

describe('color del importe', () => {
  it('rojo para gasto, verde para ingreso y neutro para transferencia', () => {
    expect(colorDeImporte('gasto')).toBe('text-destructive');
    expect(colorDeImporte('ingreso')).toBe('text-success');
    expect(colorDeImporte('neutro')).toBe('text-foreground');
  });
});
