import { P } from '@core/modelo';
import { describe, expect, it } from 'vitest';
import { permiteTipoDeGrafica } from './permiso-de-grafica';

describe('permisos del catálogo de gráficas', () => {
  const casos = [
    ['bar', P.graficas.familias.barras],
    ['line', P.graficas.familias.lineas],
    ['pie', P.graficas.familias.circulares],
    ['treemap', P.graficas.familias.jerarquia],
    ['sankey', P.graficas.familias.relaciones],
    ['historicalBand', P.graficas.familias.distribuciones],
    ['calendar', P.graficas.familias.tiempo],
    ['radar', P.graficas.familias.indicadores],
  ] as const;

  it.each(casos)('evalúa %s solo con su permiso %s', (tipo, permiso) => {
    expect(permiteTipoDeGrafica(tipo, (recibido) => recibido === permiso)).toBe(true);
    expect(permiteTipoDeGrafica(tipo, (recibido) => recibido === P.reportes.ver)).toBe(false);
  });

  it('falla cerrado cuando el visual es desconocido', () => {
    expect(permiteTipoDeGrafica('no-registrado', () => true)).toBe(false);
  });
});
