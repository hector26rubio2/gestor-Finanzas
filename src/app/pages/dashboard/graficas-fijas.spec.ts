import { describe, expect, it } from 'vitest';
import type { ChartPalette } from '@ui/chart';
import {
  opcionDeAnillo,
  opcionDeCategoriasDelResumen,
  opcionDeTendencia,
  type ContextoDeGrafica,
} from './graficas-fijas';

const palette = { text: '#111', muted: '#666', surface: '#fff' } as unknown as ChartPalette;
const ctx: ContextoDeGrafica = {
  palette,
  t: (clave) => clave,
  money: (valor) => `$${Math.round(valor).toLocaleString('es-CO')}`,
};
const distribucion = [{ name: 'Mercado', value: 720_000, color: '#115e59' }] as never;

function textoDelCentro(total: number): string {
  const opcion = opcionDeAnillo(ctx, distribucion, total) as { series: { label: { formatter: () => string } }[] };
  return opcion.series[0].label.formatter();
}

describe('anillo de gasto por categoría', () => {
  it('muestra la cifra compacta en el centro cuando el total es grande', () => {
    expect(textoDelCentro(720_000)).toContain('$720 k');
  });

  it('separa el código de moneda de la cifra compacta', () => {
    const conCodigo: ContextoDeGrafica = { ...ctx, money: (valor) => `COP ${Math.round(valor)}` };
    const opcion = opcionDeAnillo(conCodigo, distribucion, 720_000) as {
      series: { label: { formatter: () => string } }[];
    };
    expect(opcion.series[0].label.formatter()).toContain('COP 720 k');
  });

  it('muestra la cifra completa cuando el total es pequeño', () => {
    expect(textoDelCentro(45_000)).toContain('45');
    expect(textoDelCentro(45_000)).not.toContain(' k');
  });
});

describe('anillo de categorías del resumen', () => {
  const reparto = [
    { name: 'Mercado', value: 500_000, color: '#115e59' },
    { name: 'Hogar', value: 220_000, color: '#b45309' },
  ] as never;

  function opcion() {
    return opcionDeCategoriasDelResumen(ctx, reparto) as unknown as {
      legend: { show: boolean };
      series: { label: { formatter: () => string }; data: { name: string; itemStyle: { color: string } }[] }[];
    };
  }

  it('muestra el total compacto en el centro', () => {
    expect(opcion().series[0].label.formatter()).toContain('720 k');
  });

  it('oculta la leyenda del gráfico y conserva el color de cada categoría', () => {
    expect(opcion().legend.show).toBe(false);
    expect(opcion().series[0].data.map((d) => d.itemStyle.color)).toEqual(['#115e59', '#b45309']);
  });
});

describe('tendencia del resumen', () => {
  const conCompacto: ContextoDeGrafica = {
    ...ctx,
    palette: { ...palette, accent: '#6234e0' } as unknown as ChartPalette,
    compact: (valor) => `COP ${valor}`,
  };
  const opcion = opcionDeTendencia(conCompacto, [
    { label: 'a', income: 0, expense: 2_000_000 },
    { label: 'b', income: 0, expense: 1_000_000 },
  ] as never) as unknown as {
    yAxis: { axisLabel: { formatter: (v: number) => string } };
    media: { option: { yAxis: { splitNumber: number } } }[];
    series: { areaStyle: { color: { colorStops: { offset: number }[] } } }[];
  };

  it('formatea el eje con la moneda y pide unas 4 marcas en móvil', () => {
    expect(opcion.yAxis.axisLabel.formatter(2)).toBe('COP 2');
    expect(opcion.media[0].option.yAxis.splitNumber).toBe(4);
  });

  it('dibuja un área degradada del acento a transparente', () => {
    expect(opcion.series[0].areaStyle.color.colorStops).toHaveLength(2);
  });
});
