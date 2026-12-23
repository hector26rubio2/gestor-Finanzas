import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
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
  templateUrl: './grafica-fantasma.html',
})
export class GraficaFantasmaComponent {
  readonly tipo = input<TipoFantasma>('barras');
  readonly mensaje = input('');
  readonly alto = input(200);
  readonly cargando = input(false);
  private readonly i18n = inject(I18nService);
  protected readonly etiqueta = computed(
    () => this.mensaje() || this.i18n.t(this.cargando() ? 'skeleton.loading' : 'chart.table.empty'),
  );

  protected readonly guias = [24, 48, 72, 92] as const;
  protected readonly alturasBarras = ALTURAS_BARRAS;
  protected readonly puntosLinea = PUNTOS_LINEA;
  protected readonly curvaArea = CURVA_AREA;
  protected readonly segmentosAnillo = SEGMENTOS_ANILLO;
  protected readonly largosHorizontales = LARGOS_HORIZONTALES;
}
