import { describe, expect, it } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { ChartCardComponent } from './chart-card';
import type { ChartOption } from './chart';

function montar(entradas: Record<string, unknown>) {
  const montado = pruebaRender(ChartCardComponent);
  for (const [nombre, valor] of Object.entries(entradas)) montado.fixture.componentRef.setInput(nombre, valor);
  montado.cambios();
  return montado.fixture.nativeElement as HTMLElement;
}

describe('fin-chart-card sin datos', () => {
  it('muestra el fantasma con el mensaje y el tipo inferido de la opción', () => {
    const raiz = montar({
      title: 'Reparto',
      option: { series: [{ type: 'pie' }] } as ChartOption,
      hasData: false,
      empty: 'Nada por aquí',
    });
    expect(raiz.querySelector('fin-grafica-fantasma')).not.toBeNull();
    expect(raiz.querySelector('fin-chart')).toBeNull();
    expect(raiz.textContent).toContain('Nada por aquí');
    expect(raiz.querySelector('circle')).not.toBeNull();
  });

  it('respeta el tipo explícito', () => {
    const raiz = montar({
      title: 'x',
      option: { series: [{ type: 'pie' }] } as ChartOption,
      hasData: false,
      tipoFantasma: 'linea',
    });
    expect(raiz.querySelector('circle')).toBeNull();
    expect(raiz.querySelector('polyline, path')).not.toBeNull();
  });
});
