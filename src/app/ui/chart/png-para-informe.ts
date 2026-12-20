import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { cargarModulos, modulosFaltantes } from './chart-modulos';
import type { ChartPalette } from './chart-theme';
import type { ChartOption } from './tabla-alternativa';

export const PALETA_DE_IMPRESION: ChartPalette = {
  accent: '#115e59',
  danger: '#9f1239',
  warn: '#92400e',
  success: '#166534',
  text: '#182234',
  muted: '#475569',
  line: '#94a3b8',
  surface: '#ffffff',
  categorical: ['#115e59', '#92400e', '#1d4ed8', '#9f1239', '#5b21b6', '#3f6212'],
};

function ejes(opcion: unknown): readonly { type?: string; data?: readonly unknown[] }[] {
  const valor = Array.isArray(opcion) ? opcion : opcion ? [opcion] : [];
  return valor as readonly { type?: string; data?: readonly unknown[] }[];
}

/** Lienzo fijo para A4. Las categorías verticales tienen espacio extra, sin usar el tamaño del monitor. */
export function dimensionesDePapel(opcion: ChartOption): { ancho: number; alto: number } {
  const filas = Math.max(
    0,
    ...ejes(opcion.yAxis).map((eje) => (eje.type === 'category' ? (eje.data?.length ?? 0) : 0)),
  );
  return { ancho: 790, alto: Math.max(420, Math.min(700, 125 + filas * 27)) };
}

/** Lienzo aislado con esquema de papel: nunca altera el tema ni el zoom de la gráfica visible. */
export async function pngParaInforme(opcion: ChartOption): Promise<{ png: string; ancho: number; alto: number }> {
  const papel = {
    ...opcion,
    backgroundColor: 'transparent',
    animation: false,
    animationDuration: 0,
    toolbox: { show: false },
  };
  await cargarModulos(modulosFaltantes(papel));
  echarts.use([CanvasRenderer]);
  const lienzo = document.createElement('canvas');
  const { ancho, alto } = dimensionesDePapel(opcion);
  const grafica = echarts.init(lienzo, undefined, {
    renderer: 'canvas',
    width: ancho,
    height: alto,
    devicePixelRatio: 1,
  });
  try {
    grafica.setOption(
      {
        color: [...PALETA_DE_IMPRESION.categorical],
        textStyle: { color: PALETA_DE_IMPRESION.text, fontFamily: 'Arial, sans-serif', fontSize: 14 },
        ...papel,
      },
      { lazyUpdate: false },
    );
    const png = grafica.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: 'transparent' });
    if (!png.startsWith('data:image/png;base64,')) throw new Error('PNG inválido');
    return { png, ancho: ancho * 2, alto: alto * 2 };
  } finally {
    grafica.dispose();
  }
}
