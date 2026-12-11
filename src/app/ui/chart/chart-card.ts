import { Component, computed, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { ChartComponent, ChartOption } from './chart';
import { GraficaFantasmaComponent, TipoFantasma, tipoFantasmaDe } from './grafica-fantasma';

@Component({
  selector: 'fin-chart-card',
  imports: [ChartComponent, GraficaFantasmaComponent, HlmCard],
  host: { class: 'block min-w-0' },
  template: `
    <div hlmCard class="h-full gap-0 p-4" [class.border-transparent]="plana()" [class.shadow-card]="plana()">
      <header class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <h2 [class]="plana() ? 'text-base font-bold' : 'text-sm font-semibold'">{{ title() }}</h2>
          @if (description()) {
            <p class="mt-0.5 text-xs text-muted-foreground">{{ description() }}</p>
          }
        </div>
        <ng-content select="[finChartAcciones]" />
      </header>
      @if (hasData()) {
        <fin-chart class="mt-2" [option]="option()" [height]="height()" [ariaLabel]="title()" />
      } @else {
        <fin-grafica-fantasma class="mt-2" [tipo]="tipoEfectivo()" [mensaje]="empty()" [alto]="height()" />
      }
    </div>
  `,
})
export class ChartCardComponent {
  readonly title = input.required<string>();
  readonly description = input('');
  readonly option = input.required<ChartOption>();
  readonly hasData = input(true);
  readonly empty = input('');
  readonly height = input(200);
  readonly plana = input(false);
  readonly tipoFantasma = input<TipoFantasma | null>(null);
  protected readonly tipoEfectivo = computed(() => this.tipoFantasma() ?? tipoFantasmaDe(this.option()));
}
