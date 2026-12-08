import { Component, input } from '@angular/core';
import type { ChartOption } from './chart';

export type TipoFantasma = 'barras' | 'linea' | 'area' | 'anillo' | 'barras-horizontales';

interface SerieMinima {
  readonly type?: string;
  readonly areaStyle?: unknown;
}

interface OpcionMinima {
  readonly series?: SerieMinima | readonly SerieMinima[];
  readonly yAxis?: { readonly type?: string } | readonly { readonly type?: string }[];
}

const primero = <T>(valor: T | readonly T[] | undefined): T | undefined =>
  Array.isArray(valor) ? (valor[0] as T | undefined) : (valor as T | undefined);

export function tipoFantasmaDe(opcion: ChartOption): TipoFantasma {
  const { series, yAxis } = opcion as unknown as OpcionMinima;
  const serie = primero(series);
  if (serie?.type === 'pie') return 'anillo';
  if (serie?.type === 'line') return serie.areaStyle ? 'area' : 'linea';
  if (serie?.type === 'bar' && primero(yAxis)?.type === 'category') return 'barras-horizontales';
  return 'barras';
}

const ALTURAS_BARRAS = [46, 70, 38, 82, 58, 90, 64, 76] as const;
const PUNTOS_LINEA = '4,70 28,52 52,60 76,34 100,44 124,22 148,36 172,16 196,28';
const CURVA_AREA = 'M4,66 C30,66 36,34 62,38 C88,42 96,70 122,56 C148,42 156,18 196,24';
const SEGMENTOS_ANILLO = [
  { largo: 36, inicio: 0, clase: 'stroke-current text-muted-foreground/24' },
  { largo: 25, inicio: 37.5, clase: 'stroke-current text-muted-foreground/17' },
  { largo: 19, inicio: 64, clase: 'stroke-current text-muted-foreground/12' },
  { largo: 14, inicio: 84.5, clase: 'stroke-current text-muted-foreground/8' },
] as const;
const LARGOS_HORIZONTALES = [88, 72, 60, 44, 30] as const;

@Component({
  selector: 'fin-grafica-fantasma',
  host: { class: 'relative block w-full min-w-0' },
  template: `
    <div
      class="relative grid h-full w-full place-items-center"
      [class]="cargando() ? 'animate-pulse motion-reduce:animate-none' : ''"
      [attr.role]="cargando() ? 'status' : 'img'"
      [attr.aria-busy]="cargando() ? 'true' : null"
      [attr.aria-label]="mensaje() || null"
      [style.min-height.px]="alto()"
    >
      @switch (tipo()) {
        @case ('anillo') {
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
            class="absolute inset-0 m-auto h-full max-h-full w-full"
            [style.max-height.px]="alto()"
          >
            <circle
              cx="50"
              cy="50"
              r="36"
              fill="none"
              class="stroke-current text-border"
              stroke-width="14"
              opacity="0.5"
            />
            @for (segmento of segmentosAnillo; track $index) {
              <circle
                cx="50"
                cy="50"
                r="36"
                fill="none"
                stroke-width="14"
                pathLength="100"
                transform="rotate(-90 50 50)"
                [attr.stroke-dasharray]="segmento.largo + ' ' + (100 - segmento.largo)"
                [attr.stroke-dashoffset]="-segmento.inicio"
                [class]="segmento.clase"
              />
            }
          </svg>
        }
        @case ('barras-horizontales') {
          <svg
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            class="absolute inset-0 h-full w-full"
          >
            <line
              x1="40"
              y1="4"
              x2="40"
              y2="96"
              vector-effect="non-scaling-stroke"
              class="stroke-current text-border"
            />
            @for (largo of largosHorizontales; track $index) {
              <rect
                x="40"
                height="11"
                rx="2"
                class="fill-current text-muted-foreground/14"
                [attr.y]="10 + $index * 18"
                [attr.width]="largo * 1.7"
              />
              <rect
                x="6"
                width="26"
                height="5"
                rx="2"
                class="fill-current text-muted-foreground/10"
                [attr.y]="13 + $index * 18"
              />
            }
          </svg>
        }
        @case ('linea') {
          <svg
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            class="absolute inset-0 h-full w-full"
          >
            @for (y of guias; track y) {
              <line
                x1="4"
                x2="196"
                vector-effect="non-scaling-stroke"
                class="stroke-current text-border"
                [attr.y1]="y"
                [attr.y2]="y"
              />
            }
            <polyline
              fill="none"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
              vector-effect="non-scaling-stroke"
              class="stroke-current text-muted-foreground/30"
              [attr.points]="puntosLinea"
            />
          </svg>
        }
        @case ('area') {
          <svg
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            class="absolute inset-0 h-full w-full"
          >
            @for (y of guias; track y) {
              <line
                x1="4"
                x2="196"
                vector-effect="non-scaling-stroke"
                class="stroke-current text-border"
                [attr.y1]="y"
                [attr.y2]="y"
              />
            }
            <path class="fill-current text-muted-foreground/14" [attr.d]="curvaArea + ' L196,92 L4,92 Z'" />
            <path
              fill="none"
              stroke-width="3"
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
              class="stroke-current text-muted-foreground/30"
              [attr.d]="curvaArea"
            />
          </svg>
        }
        @default {
          <svg
            viewBox="0 0 200 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            class="absolute inset-0 h-full w-full"
          >
            @for (y of guias; track y) {
              <line
                x1="4"
                x2="196"
                vector-effect="non-scaling-stroke"
                class="stroke-current text-border"
                [attr.y1]="y"
                [attr.y2]="y"
              />
            }
            @for (altura of alturasBarras; track $index) {
              <rect
                width="14"
                rx="2"
                class="fill-current text-muted-foreground/14"
                [attr.x]="10 + $index * 23.5"
                [attr.y]="92 - altura"
                [attr.height]="altura"
              />
            }
          </svg>
        }
      }
      @if (mensaje()) {
        <span class="relative rounded-md bg-card/80 px-3 py-1.5 text-center text-sm text-muted-foreground">
          {{ mensaje() }}
        </span>
      }
    </div>
  `,
})
export class GraficaFantasmaComponent {
  readonly tipo = input<TipoFantasma>('barras');
  readonly mensaje = input('');
  readonly alto = input(200);
  readonly cargando = input(false);

  protected readonly guias = [24, 48, 72, 92] as const;
  protected readonly alturasBarras = ALTURAS_BARRAS;
  protected readonly puntosLinea = PUNTOS_LINEA;
  protected readonly curvaArea = CURVA_AREA;
  protected readonly segmentosAnillo = SEGMENTOS_ANILLO;
  protected readonly largosHorizontales = LARGOS_HORIZONTALES;
}
