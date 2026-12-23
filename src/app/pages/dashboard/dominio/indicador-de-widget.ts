import { conAlfa, cifraCorta } from '@shared/graficas';
import type { Widget } from '@shared/tablero/dashboard.model';
import type { ChartOption } from '@ui/chart';
import type { ContextoDeGrafica } from './graficas-fijas';

export interface EscalaDeIndicador {
  readonly min: number;
  readonly max: number;
  readonly meta: number;
  readonly valor: number;
}

export type EstadoDeIndicador = 'critical' | 'warning' | 'good';

export interface PinturaDeIndicador {
  readonly palette: ContextoDeGrafica['palette'];
  readonly colorDeEstado: string;
  readonly etiquetaDeMeta: string;
  formatear(valor: number): string;
}

type MetasDeWidget = Pick<Widget, 'goalMin' | 'goalTarget' | 'goalMax'>;

export function escalaDeIndicador(metas: MetasDeWidget, valor: number): EscalaDeIndicador {
  const min = metas.goalMin ?? 0;
  const meta = metas.goalTarget ?? 0;
  const max = metas.goalMax && metas.goalMax > min ? metas.goalMax : Math.max(valor, meta, min + 1) * 1.25;
  return { min, max, meta, valor };
}

export function fraccionEnEscala({ min, max }: EscalaDeIndicador, punto: number): number {
  return max > min ? Math.min(1, Math.max(0, (punto - min) / (max - min))) : 0;
}

function zonas(escala: EscalaDeIndicador): { low: number; mid: number } {
  const meta = fraccionEnEscala(escala, escala.meta);
  return { low: meta * 0.5, mid: meta };
}

export function estadoDeIndicador(escala: EscalaDeIndicador): EstadoDeIndicador {
  const { low, mid } = zonas(escala);
  const valor = fraccionEnEscala(escala, escala.valor);
  if (valor < low) return 'critical';
  return valor < mid ? 'warning' : 'good';
}

export function graficaDeIndicador(escala: EscalaDeIndicador, pintura: PinturaDeIndicador): ChartOption {
  const { palette } = pintura;
  const { min, max, meta, valor } = escala;
  const { low, mid } = zonas(escala);
  const comun = { startAngle: 200, endAngle: -20, min, max, radius: '96%', center: ['50%', '62%'] };
  return {
    series: [
      {
        ...comun,
        type: 'gauge' as const,
        splitNumber: 4,
        progress: { show: true, width: 16, itemStyle: { color: pintura.colorDeEstado } },
        axisLine: {
          lineStyle: {
            width: 16,
            color: [
              [low, conAlfa(palette.danger, 0.35)],
              [mid, conAlfa(palette.warn, 0.35)],
              [1, conAlfa(palette.success, 0.35)],
            ],
          },
        },
        pointer: { show: false },
        anchor: { show: false },
        axisTick: { show: false },
        splitLine: { distance: -18, length: 10, lineStyle: { color: palette.surface, width: 2 } },
        axisLabel: { distance: 26, color: palette.muted, fontSize: 12, formatter: (v: number) => cifraCorta(v) },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '24%'],
          color: palette.text,
          fontSize: 17,
          fontWeight: 700,
          formatter: () => pintura.formatear(valor),
        },
        title: { show: true, offsetCenter: [0, '46%'], color: palette.muted, fontSize: 12 },
        data: [{ value: valor, name: pintura.etiquetaDeMeta }],
      },
      {
        ...comun,
        type: 'gauge' as const,
        progress: { show: false },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: true, length: '72%', width: 4, itemStyle: { color: palette.text } },
        anchor: { show: true, size: 8, itemStyle: { color: palette.text, borderWidth: 0 } },
        detail: { show: false },
        data: [{ value: meta }],
      },
    ],
  };
}
