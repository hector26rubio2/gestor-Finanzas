import { HlmButton } from '@spartan-ng/helm/button';
import { CdkDropList, CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent, IconName } from '@ui/icon';
import { KpiComponent } from '@ui/kpi';
import { FlowItem, KPI_MIN_COLS } from '@shared/tablero/dashboard-layout';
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

@Component({
  selector: 'fin-kpi-strip',
  imports: [HlmButton, CdkDropList, FlowItemComponent, KpiComponent, IconComponent, KpiRangesEditorComponent],
  templateUrl: './kpi-strip.html',
  host: { style: 'display: contents' },
})
export class KpiStripComponent {
  readonly i18n = inject(I18nService);
  readonly FIXED_KPI_PREFIX = FIXED_KPI_PREFIX;
  readonly fixedKpis = input<readonly KpiCardConfig[]>([]);
  readonly customKpis = input<readonly CustomKpiCardConfig[]>([]);
  readonly flow = input<readonly FlowItem[]>([]);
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
