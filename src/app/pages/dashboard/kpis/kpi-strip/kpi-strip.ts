import { NgTemplateOutlet } from '@angular/common';
import { HlmButton } from '@spartan-ng/helm/button';
import { CdkDropList, CdkDragDrop } from '@angular/cdk/drag-drop';
import {
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent, IconName } from '@ui/icon';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { KpiComponent } from '@ui/kpi';
import { FlowDefault, FlowItem, KPI_MIN_COLS } from '@shared/tablero/dashboard-layout';
import { FlowResize } from '@shared/tablero/dashboard-layout.service';
import { FlowItemComponent } from '@pages/dashboard/layout/flow-item/flow-item';
import { KpiRanges, KpiStatus } from '@shared/tablero/kpi-ranges';
import { KpiRangesEditorComponent } from '@pages/dashboard/kpis/kpi-ranges-editor/kpi-ranges-editor';

export interface KpiCardConfig {
  key?: string;
  label: string;
  icon: IconName | '';
  tone: 'accent' | 'success' | 'danger';
  value: string;
  hint: string;
  series: readonly number[];
  delta: number | null;
  subirEsBueno: boolean;
  progress?: number | null;
  status?: KpiStatus | null;
  caption?: string;
  ranges?: KpiRanges | null;
}

export interface CustomKpiCardConfig extends KpiCardConfig {
  id: string;
}

export interface KpiResize {
  id: string;
  change: FlowResize;
}

export interface KpiMove {
  id: string;
  direction: number;
}

export const FIXED_KPI_PREFIX = 'fixed:';
export const CUSTOM_KPI_PREFIX = 'custom:';
export const KPI_CREADO_PREFIX = 'kpi-';

interface KpiDeCarrusel extends FlowItem {
  readonly columnas: number;
}

// Empaca páginas de dos filas, equilibrando la última sin ensanchar tarjetas.
export function distribuirKpis(items: readonly KpiDeCarrusel[]): KpiDeCarrusel[][][] {
  const paginas: KpiDeCarrusel[][][] = [];
  let filas: KpiDeCarrusel[][] = [[]];
  let usadas = 0;
  const cerrar = () => {
    const a = filas[0];
    const b = filas[1] ?? [];
    const sum = (fila: KpiDeCarrusel[]) => fila.reduce((total, item) => total + item.columnas, 0);
    while (a.length > 1) {
      const ultimo = a[a.length - 1];
      const anchoA = sum(a);
      const anchoB = sum(b);
      if (anchoB + ultimo.columnas > 24 || Math.abs(anchoA - anchoB - 2 * ultimo.columnas) >= Math.abs(anchoA - anchoB))
        break;
      b.unshift(a.pop()!);
    }
    if (a.length) paginas.push(b.length ? [a, b] : [a]);
    filas = [[]];
  };
  for (const item of items) {
    if (usadas + item.columnas > 24) {
      if (filas.length === 2) cerrar();
      else filas.push([]);
      usadas = 0;
    }
    filas[filas.length - 1].push(item);
    usadas += item.columnas;
  }
  cerrar();
  return paginas;
}

@Component({
  selector: 'fin-kpi-strip',
  imports: [
    NgTemplateOutlet,
    CarruselPaginasComponent,
    PaginaDirective,
    HlmButton,
    CdkDropList,
    FlowItemComponent,
    KpiComponent,
    IconComponent,
    KpiRangesEditorComponent,
  ],
  templateUrl: './kpi-strip.html',
  styles: `
    /* A partir de 1760 px útiles, ocho tarjetas de al menos 202 px sin tocar los spans guardados. */
    @container (width >= 1760px) {
      [data-compactar-ultrawide] {
        grid-template-columns: repeat(24, minmax(0, 1fr));
      }
      [data-compactar-ultrawide] > fin-flow-item {
        grid-column: span calc(var(--cols) * 2);
      }
      [data-compactar-ultrawide] > fin-flow-item[data-dimension-predeterminada] {
        grid-column: span 3;
      }
    }
  `,
  host: { style: 'display: contents' },
})
export class KpiStripComponent {
  readonly i18n = inject(I18nService);
  readonly FIXED_KPI_PREFIX = FIXED_KPI_PREFIX;
  readonly fixedKpis = input<readonly KpiCardConfig[]>([]);
  readonly customKpis = input<readonly CustomKpiCardConfig[]>([]);
  readonly flow = input<readonly FlowItem[]>([]);
  readonly compactarUltrawide = input(false);
  readonly conCarrusel = input(false);
  private readonly seccion = viewChild.required<ElementRef<HTMLElement>>('seccion');
  private readonly ancho = signal(0);
  protected readonly columnasVisibles = computed(() => {
    const ancho = this.ancho();
    if (this.compactarUltrawide() && ancho >= 1760) return 8;
    return Math.max(1, Math.min(4, Math.floor((ancho - 68 + 12) / 212)));
  });
  private readonly valoresPorDefecto = computed(() => new Map(this.defaults().map((item) => [item.id, item])));
  protected readonly paginasDeKpis = computed(() =>
    distribuirKpis(
      this.flow()
        .filter(({ id }) => this.cards().has(id))
        .map((item) => ({
          ...item,
          columnas: this.tieneAnchoPersonalizado(item) ? item.cols * 2 : Math.floor(24 / this.columnasVisibles()),
        })),
    ),
  );
  private readonly observarAncho = afterRenderEffect((limpiar) => {
    if (!this.conCarrusel() || this.resizable() || typeof ResizeObserver === 'undefined') return;
    const seccion = this.seccion().nativeElement;
    const observador = new ResizeObserver(([entrada]) => this.ancho.set(entrada.contentRect.width));
    observador.observe(seccion);
    limpiar(() => observador.disconnect());
  });
  readonly defaults = input<readonly FlowDefault[]>([]);
  readonly canRemove = input(false);
  readonly canCreate = input(false);
  readonly resizable = input(false);
  readonly minCols = KPI_MIN_COLS;

  readonly resize = output<KpiResize>();
  readonly move = output<KpiMove>();
  readonly drop = output<{ from: number; to: number }>();
  readonly hideKpi = output<string>();
  readonly deleteKpi = output<string>();
  readonly openCreator = output<void>();
  readonly rangesChange = output<{ id: string; ranges: KpiRanges | null | undefined }>();

  private readonly cards = computed(() => {
    const map = new Map<string, { card: KpiCardConfig; customId: string | null }>();
    for (const kpi of this.fixedKpis())
      map.set(FIXED_KPI_PREFIX + (kpi.key ?? kpi.label), { card: kpi, customId: null });
    for (const kpi of this.customKpis()) map.set(CUSTOM_KPI_PREFIX + kpi.id, { card: kpi, customId: kpi.id });
    return map;
  });

  protected tieneAnchoPersonalizado(item: FlowItem): boolean {
    const original = this.valoresPorDefecto().get(item.id);
    return !!original && original.cols !== item.cols;
  }

  etiquetaCompacta(id: string | null): string {
    switch (id) {
      case 'k-expenseConcentration':
        return this.i18n.t('dashboard.kpi.compact.expenseConcentration');
      case 'k-debtToIncome':
        return this.i18n.t('dashboard.kpi.compact.debtToIncome');
      case 'k-expenseShare':
        return this.i18n.t('dashboard.kpi.compact.expenseShare');
      case 'k-dailyIncome':
        return this.i18n.t('dashboard.kpi.compact.dailyIncome');
      case 'k-dailyExpense':
        return this.i18n.t('dashboard.kpi.compact.dailyExpense');
      default:
        return '';
    }
  }

  dropped(event: CdkDragDrop<unknown>): void {
    this.drop.emit({ from: event.previousIndex, to: event.currentIndex });
  }

  esCreado(customId: string | null): boolean {
    return !!customId && customId.startsWith(KPI_CREADO_PREFIX);
  }

  entry(id: string) {
    return this.cards().get(id) ?? null;
  }
}
