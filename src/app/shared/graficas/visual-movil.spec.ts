import { describe, expect, it } from 'vitest';
import type { ChartOption } from '@ui/chart';
import { adaptarVisualAMovil, vistaInicialEnMovil } from './visual-movil';

const compactar = (valor: number) => `${valor}`;
type Objeto = Record<string, unknown>;
const serie = (opcion: ChartOption, indice = 0) => (opcion as unknown as { series: Objeto[] }).series[indice];

describe('vistaInicialEnMovil', () => {
  it('sankey, cuerdas, calendario y matriz empiezan en tabla cuando la hay', () => {
    for (const tipo of ['sankey', 'chord', 'calendar', 'matrix'] as const)
      expect(vistaInicialEnMovil(tipo, true)).toBe('tabla');
  });

  it('sin tabla alternativa siempre se queda la gráfica', () => {
    expect(vistaInicialEnMovil('sankey', false)).toBe('grafica');
  });

  it('el resto de tipos empieza en gráfica', () => {
    for (const tipo of ['bar', 'grouped', 'pie', 'sunburst', 'line', 'treemap'] as const)
      expect(vistaInicialEnMovil(tipo, true)).toBe('grafica');
  });
});

describe('adaptarVisualAMovil', () => {
  it('oculta el toolbox en cualquier tipo', () => {
    const opcion = { toolbox: { show: true }, series: [{ type: 'bar', data: [1] }] } as unknown as ChartOption;
    expect((adaptarVisualAMovil(opcion, 'bar', compactar) as Objeto)['toolbox']).toEqual({ show: false });
  });

  it('sankey recorta etiquetas y reserva el margen justo', () => {
    const opcion = {
      series: [{ type: 'sankey', orient: 'horizontal', right: 110, label: { fontSize: 12 } }],
    } as unknown as ChartOption;
    const resultado = serie(adaptarVisualAMovil(opcion, 'sankey', compactar));
    expect(resultado['right']).toBeLessThan(110);
    expect(resultado['label']).toMatchObject({ overflow: 'truncate', fontSize: 10 });
  });

  it('sol de dos anillos deja las etiquetas dentro y recortadas', () => {
    const opcion = {
      series: [
        {
          type: 'sunburst',
          levels: [{}, { label: {} }, { label: { position: 'outside' } }],
        },
      ],
    } as unknown as ChartOption;
    const niveles = serie(adaptarVisualAMovil(opcion, 'sunburst', compactar))['levels'] as Objeto[];
    expect(niveles[2]['label']).toMatchObject({ position: 'inside', overflow: 'truncate' });
  });

  it('torta pasa la leyenda abajo y quita las consultas de ancho', () => {
    const opcion = {
      legend: { orient: 'vertical', right: 0, width: '34%' },
      media: [{}],
      series: [{ type: 'pie', center: ['32%', '50%'], label: {} }],
    } as unknown as ChartOption;
    const resultado = adaptarVisualAMovil(opcion, 'pie', compactar) as Objeto;
    expect(resultado['legend']).toMatchObject({ orient: 'horizontal', bottom: 0, type: 'plain' });
    expect(resultado['media']).toBeUndefined();
    expect(serie(resultado as unknown as ChartOption)['center']).toEqual(['50%', '44%']);
  });
});
