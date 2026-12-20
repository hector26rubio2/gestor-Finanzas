import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import type { ChartOption, ChartPalette } from '@ui/chart';
import type { Pedido } from '@shared/graficas/entorno';
import { filtrarTextoDelExplorador, textoSeguroParaCsv, vincularPuntosDeLaGrafica } from './detalle-del-explorador';

const pago = (id: string, kind: Movement['kind'], amount: number, category = 'Hogar'): Movement => ({
  id,
  date: '2026-02-15',
  kind,
  amount,
  category,
  status: 'confirmed',
  description: id,
  accountId: 'a',
});
const crearPedido = (config: Pedido['config'], movs: readonly Movement[]): Pedido => ({
  config,
  movs,
  entorno: {
    dinero: String,
    titulo: 'Test',
    palette: {} as ChartPalette,
    ctx: {
      locale: 'es-CO',
      granularidad: 'month',
      t: (k) => k,
      nombreDeCuenta: (id) => id,
      tipoDeCuenta: () => 'cash',
      tipoDeMovimiento: (m) => m.kind,
    },
  },
});

describe('detalle del Explorador', () => {
  it('busca sin distinguir tildes ni mayúsculas y combina descripción, categoría y cuenta', () => {
    const mercado = { ...pago('a', 'expense', -25, 'Víveres'), description: 'Mañana de mercado' };
    const otraCuenta = { ...mercado, id: 'b', accountId: 'b' };
    const otraCategoria = { ...mercado, id: 'c', category: 'Otros' };
    const datos = [mercado, otraCuenta, otraCategoria];
    const cuenta = (m: Movement) => (m.accountId === 'a' ? 'Ahorros Río' : 'Efectivo');
    expect(filtrarTextoDelExplorador(datos, '  MANANA viveres Rio ', cuenta)).toEqual([mercado]);
    expect(filtrarTextoDelExplorador(datos, 'sin coincidencias', cuenta)).toEqual([]);
    expect(filtrarTextoDelExplorador(datos, '  ', cuenta)).toBe(datos);
  });

  it('vincula solo los movimientos exactos de la serie de salidas del mes seleccionado', () => {
    const ingreso = pago('i', 'income', 100);
    const gasto = pago('g', 'expense', -20);
    const fueraDelMes = { ...gasto, id: 'antes', date: '2026-01-15' };
    const pedido = crearPedido({ tipo: 'grouped', dimension: 'date', dimension2: 'flow', measure: 'amount' }, [
      ingreso,
      gasto,
      fueraDelMes,
    ]);
    const etiqueta = new Intl.DateTimeFormat('es-CO', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
      new Date('2026-02-15T12:00:00Z'),
    );
    const opcion = {
      xAxis: { data: [etiqueta] },
      series: [
        { type: 'bar', name: 'charts.flow.in', data: [100] },
        { type: 'bar', name: 'charts.flow.out', data: [20] },
      ],
    } as ChartOption;
    const { puntos } = vincularPuntosDeLaGrafica(pedido, opcion);
    expect(puntos.get('detalle:0:0')?.movimientos).toEqual([ingreso]);
    expect(puntos.get('detalle:1:0')).toMatchObject({
      etiqueta: etiqueta + ' · charts.flow.out',
      valor: 20,
      movimientos: [gasto],
    });
  });

  it('no atribuye a un punto movimientos si el importe no concilia, aunque coincida el rótulo', () => {
    const pedido = crearPedido({ tipo: 'bar', dimension: 'category', measure: 'amount' }, [pago('g', 'expense', -20)]);
    const opcion = { xAxis: { data: ['Hogar'] }, series: [{ type: 'bar', data: [22] }] } as ChartOption;
    const detalle = vincularPuntosDeLaGrafica(pedido, opcion);
    expect(detalle.puntos.size).toBe(0);
    expect(detalle.opcion).toBe(opcion);
  });

  it('reconcilia la agrupación Otros con el mismo límite de la torta', () => {
    const movs = [pago('1', 'expense', -50), pago('2', 'expense', -20, 'Comida'), pago('3', 'expense', -10, 'Viaje')];
    const pedido = crearPedido({ tipo: 'pie', dimension: 'category', measure: 'amount', limit: 1 }, movs);
    const opcion = {
      series: [
        {
          type: 'pie',
          data: [
            { name: 'Hogar', value: 50, id: 'Hogar' },
            { name: 'charts.others', value: 30, id: '' },
          ],
        },
      ],
    } as ChartOption;
    expect(vincularPuntosDeLaGrafica(pedido, opcion).puntos.get('detalle:0:1')?.movimientos).toEqual(movs.slice(1));
  });

  it('protege datos de texto que comenzarían fórmulas en hoja de cálculo', () => {
    expect(textoSeguroParaCsv('=1+1')).toBe("'=1+1");
    expect(textoSeguroParaCsv(' +1')).toBe("' +1");
    expect(textoSeguroParaCsv('Hogar')).toBe('Hogar');
  });
});
