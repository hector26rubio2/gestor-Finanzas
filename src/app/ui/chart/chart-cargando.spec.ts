import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contextoDeLienzoFalso } from '@testing/lienzo-falso';
import { pruebaRender } from '@testing/prueba-render';
import { ChartComponent, type ChartOption } from './chart';
import { modulosFaltantes } from './chart-modulos';

const deTipo = (tipo: string) =>
  ({ series: [{ type: tipo, data: [{ name: 'a' }, { name: 'b' }], links: [] }] }) as ChartOption;

describe('fin-chart mientras carga', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => contextoDeLienzoFalso() as never);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300);
  });

  afterEach(() => vi.restoreAllMocks());

  it('muestra el fantasma hasta que la instancia pinta', async () => {
    const opcion = deTipo('sankey');
    expect(modulosFaltantes(opcion as object).length).toBeGreaterThan(0);
    const montado = pruebaRender(ChartComponent);
    montado.fixture.componentRef.setInput('option', opcion);
    montado.cambios();
    const raiz = montado.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('fin-grafica-fantasma')).not.toBeNull();
    await vi.waitFor(
      () => {
        montado.cambios();
        expect(raiz.querySelector('fin-grafica-fantasma')).toBeNull();
      },
      { timeout: 5000 },
    );
  });
});
