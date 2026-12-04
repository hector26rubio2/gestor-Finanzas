import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import type { ChartPalette, TablaDeEnlaces } from '@ui/chart';
import type { ContextoDeDatos } from './datos';
import type { TipoVisual } from './modelo';
import { construirVisual } from './visual';

const palette: ChartPalette = {
  accent: '#00f',
  danger: '#f00',
  warn: '#fa0',
  success: '#0a0',
  text: '#000',
  muted: '#888',
  line: '#ccc',
  surface: '#fff',
  categorical: ['#111', '#222'],
};

const ctx: ContextoDeDatos = {
  locale: 'es-CO',
  granularidad: 'day',
  t: (clave) => clave,
  nombreDeCuenta: (id) => id,
  tipoDeCuenta: (id) => id,
  tipoDeMovimiento: (movimiento) => movimiento.kind,
};

const gasto = (id: string, accountId: string, category: string, amount: number): Movement =>
  ({
    id,
    date: '2026-08-01',
    description: id,
    accountId,
    category,
    kind: 'expense',
    effect: 'expense',
    amount: -amount,
    status: 'confirmed',
  }) as Movement;

const MOVIMIENTOS = [
  gasto('a', 'Efectivo', 'Ocio', 20),
  gasto('b', 'Banco', 'Mercado', 80),
  gasto('c', 'Banco', 'Mercado', 15),
];

const construir = (tipo: TipoVisual, medida: 'expense' | 'count' = 'expense') =>
  (
    construirVisual({
      config: { tipo, dimension: 'account', dimension2: 'category', measure: medida },
      movs: MOVIMIENTOS,
      entorno: { palette, ctx, dinero: (valor) => `$${valor}`, titulo: 'Flujo' },
    }) as { tablaAlternativa?: TablaDeEnlaces }
  ).tablaAlternativa;

describe('tabla alternativa de las gráficas de enlaces', () => {
  it.each(['sankey', 'chord', 'graph'] as const)('«%s» entrega sus enlaces de mayor a menor', (tipo) => {
    const tabla = construir(tipo)!;

    expect(tabla.filas).toEqual([
      { origen: 'Banco', destino: 'Mercado', valor: 95 },
      { origen: 'Efectivo', destino: 'Ocio', valor: 20 },
    ]);
    expect(tabla.formato(95)).toBe('$95');
    expect(tabla.locale).toBe('es-CO');
  });

  it('al contar movimientos el valor no se muestra como dinero', () => {
    expect(construir('sankey', 'count')!.formato(2)).toBe('2');
  });

  it('las gráficas que no son de enlaces no ofrecen tabla', () => {
    expect(construir('sunburst')).toBeUndefined();
    expect(construir('bar')).toBeUndefined();
  });
});
