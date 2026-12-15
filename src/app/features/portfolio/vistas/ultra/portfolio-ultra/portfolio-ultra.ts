import { Component, inject } from '@angular/core';
import { CarteraDetalleComponent } from '../../../componentes/detalle-de-inversion/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraCostoValorComponent } from '../../../componentes/grafica-costo-valor/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../../../componentes/indicadores-de-cartera/indicadores-de-cartera';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-portfolio-ultra',
  imports: [
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraCostoValorComponent,
    IndicadoresDeCarteraComponent,
    CarteraTablaComponent,
  ],
  template: `
    <div class="flex h-full min-h-0 min-w-0 flex-col gap-4" data-slot="terminal">
      <fin-cartera-indicadores class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-4 [grid-template-columns:minmax(0,3fr)_minmax(0,5fr)_minmax(0,3fr)]"
      >
        <div
          data-responsive-charts
          class="relative grid min-h-0 min-w-0 grid-rows-[auto_minmax(16rem,1fr)] gap-4 overflow-y-auto"
          data-slot="columna-de-graficas"
        >
          <fin-cartera-distribucion />
          <fin-cartera-costo-valor />
        </div>
        <div class="relative flex min-h-0 min-w-0 flex-col overflow-y-auto" data-slot="columna-de-activos">
          <fin-cartera-tabla />
        </div>
        <div class="relative min-h-0 min-w-0 overflow-y-auto" data-slot="columna-de-detalle">
          <fin-cartera-detalle data-slot="panel-lateral" />
        </div>
      </div>
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'patrimonio-ultra' },
})
export class PortfolioUltraComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
