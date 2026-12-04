import { getInstanceByDom } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { ChartComponent, type ChartOption } from './chart';
import { modulosFaltantes } from './chart-modulos';

const TIPOS_CON_MODULO_PROPIO = ['sankey', 'chord'];
const barras = { xAxis: { type: 'category' }, yAxis: {}, series: [{ type: 'bar', data: [] }] } as ChartOption;
const deTipo = (tipo: string) =>
  ({
    series: [{ type: tipo, data: [{ name: 'a' }, { name: 'b' }], links: [{ source: 'a', target: 'b', value: 1 }] }],
  }) as ChartOption;
const sinCargar = () => TIPOS_CON_MODULO_PROPIO.find((tipo) => modulosFaltantes(deTipo(tipo) as object).length > 0);

function contextoDeLienzoFalso(): CanvasRenderingContext2D {
  const degradado = { addColorStop: () => undefined };
  const respuestas: Record<string, unknown> = {
    measureText: () => ({ width: 1 }),
    createLinearGradient: () => degradado,
    createRadialGradient: () => degradado,
    getImageData: () => ({ data: [] }),
    getLineDash: () => [],
  };
  return new Proxy(respuestas, {
    get: (destino, clave: string) => (clave in destino ? destino[clave] : () => undefined),
    set: (destino, clave: string, valor) => {
      destino[clave] = valor;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function montar() {
  const montado = pruebaRender(ChartComponent);
  const lienzo = () => (montado.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.lienzo')!;
  const poner = (opcion: ChartOption) => {
    montado.fixture.componentRef.setInput('option', opcion);
    montado.cambios();
  };
  const instancia = () => getInstanceByDom(lienzo());
  const tiposPintados = () =>
    (instancia()?.getOption()?.['series'] as { type: string }[] | undefined)?.map((s) => s.type);
  return { poner, instancia, tiposPintados };
}

describe('fin-chart, módulos de echarts que llegan después de crear la gráfica', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextoDeLienzoFalso() as never);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300);
  });

  afterEach(() => vi.restoreAllMocks());

  it('al cambiar de barras a un tipo aún sin cargar (sankey) recrea la instancia, que no conoce el módulo nuevo', async () => {
    const { poner, instancia, tiposPintados } = montar();
    poner(barras);
    await vi.waitFor(() => expect(tiposPintados()).toEqual(['bar']), { timeout: 5000 });
    const deBarras = instancia()!;
    const tardio = sinCargar()!;
    expect(tardio).toBeDefined();

    poner(deTipo(tardio));
    await vi.waitFor(() => expect(tiposPintados()).toEqual([tardio]), { timeout: 5000 });
    const recreada = instancia();

    expect(recreada).not.toBe(deBarras);
    expect(deBarras.isDisposed()).toBe(true);

    poner(deTipo(tardio));

    expect(instancia()).toBe(recreada);
  });
});
