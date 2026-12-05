import { getInstanceByDom, getMap } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contextoDeLienzoFalso } from '@testing/lienzo-falso';
import { pruebaRender } from '@testing/prueba-render';
import { ChartComponent, type ChartOption } from './chart';
import { modulosFaltantes } from './chart-modulos';
import { MAPA_DE_ZONAS, ZONAS_DEL_MAPA } from './mapa-de-zonas';

const mapa = {
  visualMap: { min: 0, max: 10 },
  series: [{ type: 'map', map: MAPA_DE_ZONAS, data: [{ name: ZONAS_DEL_MAPA[0], value: 10 }] }],
} as ChartOption;
const lineas = {
  xAxis: {},
  yAxis: {},
  series: [
    {
      type: 'lines',
      coordinateSystem: 'cartesian2d',
      data: [
        {
          coords: [
            [0, 0],
            [1, 1],
          ],
        },
      ],
    },
  ],
} as ChartOption;
const propia = {
  xAxis: { type: 'category', data: ['a'] },
  yAxis: {},
  series: [
    {
      type: 'custom',
      renderItem: () => ({ type: 'circle', shape: { cx: 1, cy: 1, r: 1 } }),
      data: [[0, 1]],
    },
  ],
} as ChartOption;

describe('fin-chart, los tipos custom, lines y map', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextoDeLienzoFalso() as never);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300);
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['map', mapa],
    ['lines', lineas],
    ['custom', propia],
  ])('«%s» carga su módulo bajo demanda y pinta', async (tipo, opcion) => {
    const montado = pruebaRender(ChartComponent);
    montado.fixture.componentRef.setInput('option', opcion);
    montado.cambios();
    const lienzo = () => (montado.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.lienzo')!;

    await vi.waitFor(
      () => expect((getInstanceByDom(lienzo())?.getOption()?.['series'] as { type: string }[])?.[0]?.type).toBe(tipo),
      { timeout: 5000 },
    );
    expect(modulosFaltantes(opcion as object)).not.toContain(tipo);
  });

  it('el mapa registrado es propio y sus zonas coinciden con las que usa el constructor', async () => {
    const montado = pruebaRender(ChartComponent);
    montado.fixture.componentRef.setInput('option', mapa);
    montado.cambios();

    await vi.waitFor(() => expect(getMap(MAPA_DE_ZONAS)).toBeTruthy(), { timeout: 5000 });
    const geo = getMap(MAPA_DE_ZONAS) as unknown as { geoJSON: { features: { properties: { name: string } }[] } };

    expect(geo.geoJSON.features.map((zona) => zona.properties.name)).toEqual([...ZONAS_DEL_MAPA]);
  });
});
