import { describe, expect, it } from 'vitest';
import { clasificar, montoConSigno, montoDeGasto, totalDeGastos } from './economia';
import type { Movement } from '../modelo/view-model';

function movimiento(parcial: Partial<Movement>): Movement {
  return {
    id: 'm',
    date: '2026-01-01',
    description: 'x',
    accountId: 'a',
    category: 'c',
    kind: 'expense',
    amount: -10,
    status: 'confirmed',
    ...parcial,
  };
}

const formatear = (valor: number) => `$${valor}`;

const CASOS: readonly {
  nombre: string;
  movimiento: Partial<Movement>;
  efecto: 'income' | 'expense' | 'neutral';
  flujo: 'entra' | 'sale' | 'ninguno';
  tono: 'ingreso' | 'gasto' | 'neutro';
  conSigno: string;
  porFlujo: string;
}[] = [
  {
    nombre: 'gasto',
    movimiento: { kind: 'expense', amount: -10 },
    efecto: 'expense',
    flujo: 'sale',
    tono: 'gasto',
    conSigno: '−$10',
    porFlujo: '−$10',
  },
  {
    nombre: 'ingreso',
    movimiento: { kind: 'income', amount: 25 },
    efecto: 'income',
    flujo: 'entra',
    tono: 'ingreso',
    conSigno: '+$25',
    porFlujo: '+$25',
  },
  {
    nombre: 'transferencia saliente',
    movimiento: { kind: 'expense', movementSubtype: 'transfer', amount: -40 },
    efecto: 'neutral',
    flujo: 'sale',
    tono: 'neutro',
    conSigno: '$40',
    porFlujo: '−$40',
  },
  {
    nombre: 'transferencia entrante',
    movimiento: { kind: 'income', movementSubtype: 'transfer', amount: 40 },
    efecto: 'neutral',
    flujo: 'entra',
    tono: 'neutro',
    conSigno: '$40',
    porFlujo: '+$40',
  },
  {
    nombre: 'pago de tarjeta',
    movimiento: { kind: 'payment', amount: -90 },
    efecto: 'neutral',
    flujo: 'sale',
    tono: 'neutro',
    conSigno: '$90',
    porFlujo: '−$90',
  },
  {
    nombre: 'préstamo',
    movimiento: { kind: 'income', loanRole: 'borrowed', effect: 'neutral', amount: 500 },
    efecto: 'neutral',
    flujo: 'entra',
    tono: 'neutro',
    conSigno: '$500',
    porFlujo: '+$500',
  },
  {
    nombre: 'avance',
    movimiento: { kind: 'income', movementSubtype: 'advance', amount: 70 },
    efecto: 'neutral',
    flujo: 'entra',
    tono: 'neutro',
    conSigno: '$70',
    porFlujo: '+$70',
  },
  {
    nombre: 'monto cero',
    movimiento: { kind: 'expense', amount: 0 },
    efecto: 'expense',
    flujo: 'ninguno',
    tono: 'gasto',
    conSigno: '−$0',
    porFlujo: '$0',
  },
];

describe('clasificar', () => {
  it.each(CASOS)('$nombre', ({ movimiento: parcial, efecto, flujo, tono }) => {
    expect(clasificar(movimiento(parcial))).toEqual({ efecto, flujo, tono });
  });
});

describe('montoConSigno', () => {
  it.each(CASOS)('$nombre por efecto', ({ movimiento: parcial, conSigno, tono }) => {
    const resultado = montoConSigno(movimiento(parcial), formatear);
    expect(resultado.texto).toBe(conSigno);
    expect(resultado.tono).toBe(tono);
  });

  it.each(CASOS)('$nombre por flujo', ({ movimiento: parcial, porFlujo }) => {
    expect(montoConSigno(movimiento(parcial), formatear, 'flujo').texto).toBe(porFlujo);
  });

  it('expone signo y clase de color', () => {
    expect(montoConSigno(movimiento({ kind: 'income', amount: 5 }), formatear)).toEqual({
      texto: '+$5',
      signo: '+',
      tono: 'ingreso',
      clase: 'text-success',
    });
    expect(montoConSigno(movimiento({ kind: 'payment', amount: -5 }), formatear).clase).toBe('text-foreground');
    expect(montoConSigno(movimiento({ kind: 'expense', amount: -5 }), formatear).clase).toBe('text-destructive');
  });
});

describe('gasto propio de una compra compartida', () => {
  it('descuenta la parte ajena y el reverso la devuelve', () => {
    const compra = movimiento({ amount: -2000, effect: 'expense', parteAjena: 1200 });
    const reverso = movimiento({ amount: 2000, effect: 'expense', parteAjena: 1200, esReverso: true });
    expect(montoDeGasto(compra)).toBe(800);
    expect(montoDeGasto(reverso)).toBe(-800);
    expect(totalDeGastos([compra, reverso])).toBe(0);
    expect(montoDeGasto(movimiento({ amount: -2000, effect: 'neutral', parteAjena: 1200 }))).toBe(0);
  });
});
