import { describe, expect, it } from 'vitest';
import type { ChartPalette } from '@ui/chart';
import { opcionDeAnillo, type ContextoDeGrafica } from './graficas-fijas';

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

  it('muestra la cifra completa cuando el total es pequeño', () => {
    expect(textoDelCentro(45_000)).toContain('45');
    expect(textoDelCentro(45_000)).not.toContain(' k');
  });
});
