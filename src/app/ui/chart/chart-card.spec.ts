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
  it('muestra el mensaje accesible sin figura de datos ficticia', () => {
    const raiz = montar({
      title: 'Reparto',
      option: { series: [{ type: 'pie' }] } as ChartOption,
      hasData: false,
      empty: 'Nada por aquí',
    });
    expect(raiz.querySelector('fin-grafica-fantasma')).not.toBeNull();
    expect(raiz.querySelector('fin-chart')).toBeNull();
    expect(raiz.textContent).toContain('Nada por aquí');
    expect(raiz.querySelector('fin-grafica-fantasma svg')).toBeNull();
    expect(raiz.querySelector('[role=status]')?.getAttribute('aria-label')).toBe('Nada por aquí');
  });

  it('mantiene el estado vacío incluso con un tipo explícito', () => {
    const raiz = montar({
      title: 'x',
      option: { series: [{ type: 'pie' }] } as ChartOption,
      hasData: false,
      tipoFantasma: 'linea',
      empty: 'Sin serie',
    });
    expect(raiz.querySelector('circle')).toBeNull();
    expect(raiz.querySelector('fin-grafica-fantasma svg')).toBeNull();
    expect(raiz.querySelector('[role=status]')?.getAttribute('aria-label')).toBe('Sin serie');
  });
});
