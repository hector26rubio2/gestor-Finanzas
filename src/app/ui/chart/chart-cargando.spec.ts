import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contextoDeLienzoFalso } from '@testing/lienzo-falso';
import { pruebaRender } from '@testing/prueba-render';
import { ChartComponent, type ChartOption } from './chart';
import type { WritableSignal } from '@angular/core';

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
    const montado = pruebaRender(ChartComponent);
    montado.fixture.componentRef.setInput('option', opcion);
    montado.cambios();
    await montado.estable();
    (montado.component as unknown as { pintada: WritableSignal<boolean> }).pintada.set(false);
    montado.cambios();
    const raiz = montado.fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('fin-grafica-fantasma')).not.toBeNull();
    montado.fixture.componentRef.setInput('option', deTipo('sankey'));
    await vi.waitFor(
      () => {
        montado.cambios();
        expect(raiz.querySelector('fin-grafica-fantasma')).toBeNull();
      },
      { timeout: 5000 },
    );
  });
});
