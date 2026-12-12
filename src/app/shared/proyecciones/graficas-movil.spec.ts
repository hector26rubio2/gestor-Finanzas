import { describe, expect, it } from 'vitest';
import type { ChartOption } from '@ui/chart';
import { adaptarGraficaAMovil } from './graficas-movil';

const compactar = (valor: number) => `${valor / 1000} k`;

function opcion(extra: Record<string, unknown> = {}): ChartOption {
  return {
    grid: { top: 40, right: 18, bottom: 40, left: 12 },
    legend: { type: 'scroll', top: 0, left: 0, right: 84 },
    toolbox: { show: true, feature: { saveAsImage: {} } },
    xAxis: { type: 'category', data: ['a', 'b', 'c'] },
    yAxis: { type: 'value', axisLabel: { color: 'x', formatter: () => 'z' } },
    series: [
      { name: 'A', type: 'line', stack: 's', data: [100_000, 200_000, 300_000] },
      { name: 'B', type: 'line', stack: 's', data: [50_000, 50_000, 50_000] },
    ],
    ...extra,
  } as ChartOption;
}

const comoObjeto = (o: ChartOption) => o as Record<string, any>;

describe('adaptarGraficaAMovil', () => {
  it('oculta la barra de herramientas', () => {
    expect(comoObjeto(adaptarGraficaAMovil(opcion(), { compactar }))['toolbox']).toEqual({ show: false });
  });

  it('deja la leyenda simple, a todo el ancho y sin reservar espacio para los iconos', () => {
    const { legend } = comoObjeto(adaptarGraficaAMovil(opcion(), { compactar }));
    expect(legend.type).toBe('plain');
    expect(legend.right).toBe(0);
    expect(legend.left).toBe(0);
  });

  it('reserva arriba una fila de leyenda por cada tres series', () => {
    const cuatro = opcion({
      series: ['A', 'B', 'C', 'D'].map((name) => ({ name, type: 'bar', data: [1] })),
    });
    const una = comoObjeto(adaptarGraficaAMovil(opcion(), { compactar }))['grid'].top;
    const dos = comoObjeto(adaptarGraficaAMovil(cuatro, { compactar }))['grid'].top;
    expect(dos).toBeGreaterThan(una);
  });

  it('pone cuatro marcas limpias en el eje de valores sumando las series apiladas', () => {
    const { yAxis } = comoObjeto(adaptarGraficaAMovil(opcion(), { compactar }));
    expect(yAxis).toMatchObject({ min: 0, splitNumber: 4 });
    expect(yAxis.max).toBeGreaterThanOrEqual(350_000);
    expect(yAxis.max / yAxis.interval).toBe(3);
    expect(yAxis.axisLabel.formatter(100_000)).toBe('100 k');
    expect(yAxis.axisLabel.color).toBe('x');
  });

  it('incluye las líneas de meta al calcular el máximo', () => {
    const conMeta = opcion({
      series: [
        {
          name: 'A',
          type: 'line',
          data: [10, 20],
          markLine: { data: [{ yAxis: 900_000 }] },
        },
      ],
    });
    expect(comoObjeto(adaptarGraficaAMovil(conMeta, { compactar }))['yAxis'].max).toBeGreaterThanOrEqual(900_000);
  });

  it('no toca un eje de categorías en y', () => {
    const horizontal = opcion({ yAxis: { type: 'category', data: ['x'] } });
    expect(comoObjeto(adaptarGraficaAMovil(horizontal, { compactar }))['yAxis']).toEqual({
      type: 'category',
      data: ['x'],
    });
  });

  it('con valores negativos solo compacta la etiqueta', () => {
    const negativa = opcion({ series: [{ name: 'A', type: 'line', data: [-5, 10] }] });
    const { yAxis } = comoObjeto(adaptarGraficaAMovil(negativa, { compactar }));
    expect(yAxis.max).toBeUndefined();
    expect(yAxis.axisLabel.formatter(2000)).toBe('2 k');
  });

  it('en barras horizontales deja tres marcas en el eje x sin solaparse y con su formato', () => {
    const formato = (valor: number) => `m${valor}`;
    const horizontal = opcion({
      xAxis: { type: 'value', axisLabel: { formatter: formato } },
      yAxis: { type: 'category', data: ['a', 'b'] },
      series: [{ name: 'A', type: 'bar', data: [10_000, 57_000] }],
    });
    const { xAxis } = comoObjeto(adaptarGraficaAMovil(horizontal, { compactar }));
    expect(xAxis.splitNumber).toBe(3);
    expect(xAxis.axisLabel).toEqual({ formatter: formato, hideOverlap: true });
  });

  it('en un eje de tiempo en x deja tres marcas sin solaparse', () => {
    const conTiempo = opcion({ xAxis: { type: 'time', axisLabel: { color: 'x' } } });
    const { xAxis } = comoObjeto(adaptarGraficaAMovil(conTiempo, { compactar }));
    expect(xAxis.splitNumber).toBe(3);
    expect(xAxis.axisLabel).toMatchObject({ color: 'x', hideOverlap: true });
  });

  it('no inventa leyenda si la gráfica no la tiene', () => {
    const sin = opcion();
    delete (sin as Record<string, unknown>)['legend'];
    expect(comoObjeto(adaptarGraficaAMovil(sin, { compactar }))['legend']).toBeUndefined();
  });
});
