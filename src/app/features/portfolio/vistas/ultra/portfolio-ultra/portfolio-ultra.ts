import { Component, computed, inject, input, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SegmentedComponent } from '@ui/segmented';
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
  ],
  template: `
    <div class="flex h-full min-h-0 min-w-0 flex-col" [class]="compacto() ? 'gap-3' : 'gap-4'" data-slot="terminal">
      <fin-cartera-indicadores class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch"
        [class]="
          compacto()
            ? 'gap-3 grid-cols-[minmax(16rem,31%)_minmax(0,1fr)]'
            : 'gap-4 grid-cols-[minmax(0,3fr)_minmax(0,8fr)]'
        "
      >
        <div
          data-responsive-charts
          class="relative grid min-h-0 min-w-0 overflow-y-auto"
          [class]="compacto() ? 'grid-rows-[auto_minmax(13rem,1fr)] gap-3' : 'grid-rows-[auto_minmax(16rem,1fr)] gap-4'"
          data-slot="columna-de-graficas"
        >
          <fin-cartera-distribucion [altoAnillo]="compacto() ? 144 : 190" />
          <div class="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-2">
            <fin-segmented
              data-slot="selector-grafica-de-cartera"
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
        </div>
        <div class="relative flex min-h-0 min-w-0 flex-col overflow-hidden" data-slot="columna-de-activos">
          <fin-cartera-tabla [detalleEnInspector]="true" />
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
  protected readonly i18n = inject(I18nService);
  protected readonly grafica = signal<'costo' | 'evolucion'>('costo');
  protected readonly opciones = computed(() => [
    { value: 'costo', label: this.i18n.t('portfolio.chart.costTab') },
    { value: 'evolucion', label: this.i18n.t('portfolio.chart.evolutionTab') },
  ]);

  protected elegirGrafica(valor: string): void {
    if (valor === 'costo' || valor === 'evolucion') this.grafica.set(valor);
  }
}
