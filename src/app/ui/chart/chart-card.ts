import { Component, computed, inject, input, output, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import {
  HlmDropdownMenu,
  HlmDropdownMenuItem,
  HlmDropdownMenuLabel,
  HlmDropdownMenuSeparator,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { ChartComponent, ChartOption } from './chart';
import { GraficaFantasmaComponent, TipoFantasma, tipoFantasmaDe } from './grafica-fantasma';

export interface OpcionDeMenuDeGrafica {
  readonly value: string;
  readonly label: string;
}

export interface GrupoDeMenuDeGrafica {
  readonly titulo: string;
  readonly opciones: readonly OpcionDeMenuDeGrafica[];
  readonly valor: string;
  readonly cambiar: (valor: string) => void;
}

@Component({
  selector: 'fin-chart-card',
  imports: [
    ChartComponent,
    GraficaFantasmaComponent,
    HlmButton,
    HlmCard,
    HlmDropdownMenu,
    HlmDropdownMenuItem,
    HlmDropdownMenuLabel,
    HlmDropdownMenuSeparator,
    HlmDropdownMenuTrigger,
    IconComponent,
  ],
  host: { class: 'block min-w-0', '[class.h-full]': "height() === 'fill'" },
  template: `
    <div hlmCard class="h-full gap-0 p-4" [class.border-transparent]="plana()" [class.shadow-card]="plana()">
      <header class="flex items-start justify-between gap-2" [class.flex-wrap]="!menu()">
        <div class="min-w-0" [class.flex-1]="menu()">
          <h2 [class]="plana() ? 'text-base font-bold' : 'text-sm font-semibold'">{{ title() }}</h2>
          @if (description()) {
            <p class="mt-0.5 text-xs text-muted-foreground">{{ description() }}</p>
          }
        </div>
        <ng-content select="[finChartAcciones]" />
        @if (menu()) {
          <ng-template #menuDeGrafica>
            <div hlmDropdownMenu class="min-w-[220px]" data-slot="menu-de-grafica">
              @for (grupo of grupos(); track grupo.titulo) {
                <div hlmDropdownMenuLabel>{{ grupo.titulo }}</div>
                @for (opcion of grupo.opciones; track opcion.value) {
                  <button
                    hlmDropdownMenuItem
                    type="button"
                    class="min-h-11 justify-between"
                    role="menuitemradio"
                    [attr.aria-checked]="opcion.value === grupo.valor"
                    (triggered)="grupo.cambiar(opcion.value)"
                  >
                    {{ opcion.label }}
                    @if (opcion.value === grupo.valor) {
                      <fin-icon name="check" class="text-primary [--icon-size:16px]" />
                    }
                  </button>
                }
                <div hlmDropdownMenuSeparator></div>
              }
              <button hlmDropdownMenuItem type="button" class="min-h-11" (triggered)="descargar()">
                <fin-icon name="download" /> {{ i18n.t('chart.menu.download') }}
              </button>
            </div>
          </ng-template>
          <button
            hlmBtn
            type="button"
            variant="ghost"
            size="icon"
            class="-me-2 -mt-1 size-11 shrink-0 rounded-full"
            data-slot="opciones-de-grafica"
            aria-haspopup="menu"
            align="end"
            [attr.aria-label]="i18n.t('chart.menu.options', { name: title() })"
            [hlmDropdownMenuTrigger]="menuDeGrafica"
          >
            <fin-icon name="more" class="[--icon-size:22px]" />
          </button>
        }
      </header>
      @if (hasData()) {
        <fin-chart
          class="mt-2"
          [option]="option()"
          [height]="height()"
          [ariaLabel]="title()"
          [zoomTemporal]="!!zoomObjetivo()"
          [zoomObjetivo]="zoomObjetivo()"
          [fechaDestacada]="fechaDestacada()"
          (pick)="pick.emit($event)"
        />
      } @else {
        <fin-grafica-fantasma
          class="mt-2"
          [class.flex-1]="height() === 'fill'"
          [tipo]="tipoEfectivo()"
          [mensaje]="empty()"
          [alto]="altoFantasma()"
        />
      }
    </div>
  `,
})
export class ChartCardComponent {
  protected readonly i18n = inject(I18nService);
  readonly title = input.required<string>();
  readonly description = input('');
  readonly option = input.required<ChartOption>();
  readonly hasData = input(true);
  readonly empty = input('');
  readonly height = input<number | 'fill'>(200);
  protected readonly altoFantasma = computed(() => {
    const alto = this.height();
    return alto === 'fill' ? 200 : alto;
  });
  readonly zoomObjetivo = input<{ desde: number; hasta: number } | null>(null);
  readonly fechaDestacada = input<number | null>(null);
  readonly pick = output<string>();
  readonly plana = input(false);
  readonly menu = input(false);
  readonly grupos = input<readonly GrupoDeMenuDeGrafica[]>([]);
  readonly tipoFantasma = input<TipoFantasma | null>(null);
  protected readonly tipoEfectivo = computed(() => this.tipoFantasma() ?? tipoFantasmaDe(this.option()));
  private readonly grafica = viewChild(ChartComponent);

  protected descargar(): void {
    this.grafica()?.descargar(this.title());
  }
}
