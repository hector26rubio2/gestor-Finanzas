import { Component, computed, inject, input, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SegmentedComponent } from '@ui/segmented';
import { PortfolioFachada } from '../../../portfolio.fachada';
import { PatrimonioTabletaComposicionComponent } from '../../tableta/patrimonio-tableta-composicion/patrimonio-tableta-composicion';
import { CarteraEvolucionComponent } from '../../../componentes/grafica-evolucion/grafica-evolucion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraCostoValorComponent } from '../../../componentes/grafica-costo-valor/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../../../componentes/indicadores-de-cartera/indicadores-de-cartera';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';

@Component({
  selector: 'app-portfolio-ultra',
  imports: [
    CarteraDistribucionComponent,
    CarteraCostoValorComponent,
    CarteraEvolucionComponent,
    SegmentedComponent,
    IndicadoresDeCarteraComponent,
    CarteraTablaComponent,
    PatrimonioTabletaComposicionComponent,
  ],
  template: `
    <div class="flex h-full min-h-0 min-w-0 flex-col" [class]="compacto() ? 'gap-3' : 'gap-4'" data-slot="terminal">
      <fin-cartera-indicadores class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 items-stretch"
        [class]="
          verticalEnTableta()
            ? 'gap-3 grid-cols-1 grid-rows-[auto_minmax(0,1fr)]'
            : compacto()
              ? 'gap-3 grid-cols-[minmax(16rem,31%)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'
              : 'gap-4 grid-cols-[minmax(0,3fr)_minmax(0,8fr)] grid-rows-[minmax(0,1fr)]'
        "
      >
        <div
          data-responsive-charts
          class="relative grid min-h-0 min-w-0 overflow-y-auto"
          [class]="
            orientacionTableta() !== null
              ? 'grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-2 overflow-hidden'
              : compacto()
                ? 'grid-rows-[auto_minmax(13rem,1fr)] gap-3'
                : 'grid-rows-[auto_minmax(16rem,1fr)] gap-4'
          "
          data-slot="columna-de-graficas"
        >
          @if (orientacionTableta() !== null) {
            <fin-segmented
              data-slot="selector-grafica-de-cartera"
              [compacto]="true"
              [anchoCompleto]="true"
              [class]="verticalEnTableta() ? '' : '[&_button]:px-1.5! [&_button]:text-xs'"
              [value]="graficaTableta()"
              [options]="opcionesTableta()"
              [ariaLabel]="i18n.t('portfolio.chart.options')"
              (valueChange)="elegirGraficaTableta($event)"
            />
            <div
              class="min-h-0 min-w-0 [&_[hlmCard]]:p-3!"
              [class]="verticalEnTableta() ? (fachada.hasInvestments() ? 'h-[13.75rem]' : 'h-[9.75rem]') : 'h-full'"
              data-slot="grafica-activa"
            >
              @switch (graficaTableta()) {
                @case ('distribucion') {
                  <app-patrimonio-tableta-composicion [enFila]="verticalEnTableta()" [compacta]="true" />
                }
                @case ('evolucion') {
                  <fin-cartera-evolucion [alto]="verticalEnTableta() ? altoVertical() : 'fill'" />
                }
                @default {
                  <fin-cartera-costo-valor [alto]="verticalEnTableta() ? altoVertical() : 'fill'" />
                }
              }
            </div>
          } @else {
            <fin-cartera-distribucion [altoAnillo]="compacto() ? 144 : 190" />
            <div class="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2">
              <fin-segmented
                data-slot="selector-grafica-de-cartera"
                [compacto]="false"
                [value]="grafica()"
                [options]="opciones()"
                [ariaLabel]="i18n.t('portfolio.chart.options')"
                (valueChange)="elegirGrafica($event)"
              />
              @if (grafica() === 'evolucion') {
                <fin-cartera-evolucion />
              } @else {
                <fin-cartera-costo-valor />
              }
            </div>
          }
        </div>
        <div class="relative flex min-h-0 min-w-0 flex-col overflow-hidden" data-slot="columna-de-activos">
          <fin-cartera-tabla
            [class]="orientacionTableta() !== null ? '[&_fin-table]:min-h-0!' : ''"
            [detalleEnInspector]="true"
            [filtrosEnPopover]="orientacionTableta() === 'horizontal'"
          />
        </div>
      </div>
    </div>
  `,
  host: {
    class: 'block h-full min-h-0 min-w-0 flex-1',
    '[attr.data-slot]': "compacto() ? 'patrimonio-terminal-compacta' : 'patrimonio-ultra'",
  },
})
export class PortfolioUltraComponent {
  readonly compacto = input(false);
  readonly orientacionTableta = input<'horizontal' | 'vertical' | null>(null);
  protected readonly verticalEnTableta = computed(() => this.orientacionTableta() === 'vertical');
  protected readonly i18n = inject(I18nService);
  protected readonly grafica = signal<'costo' | 'evolucion'>('costo');
  protected readonly opciones = computed(() => [
    { value: 'costo', label: this.i18n.t('portfolio.chart.costTab') },
    { value: 'evolucion', label: this.i18n.t('portfolio.chart.evolutionTab') },
  ]);

  protected readonly fachada = inject(PortfolioFachada);
  protected readonly graficaTableta = signal<'distribucion' | 'costo' | 'evolucion'>('distribucion');
  protected readonly altoVertical = computed(() => (this.fachada.hasInvestments() ? 154 : 96));
  protected readonly opcionesTableta = computed(() => [
    { value: 'distribucion', label: this.i18n.t('portfolio.chart.distributionTab') },
    ...this.opciones(),
  ]);

  protected elegirGraficaTableta(valor: string): void {
    if (valor === 'distribucion' || valor === 'costo' || valor === 'evolucion') this.graficaTableta.set(valor);
  }

  protected elegirGrafica(valor: string): void {
    if (valor === 'costo' || valor === 'evolucion') this.grafica.set(valor);
  }
}
