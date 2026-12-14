import { Component, inject } from '@angular/core';
import { CarteraDetalleComponent } from '../../../componentes/detalle-de-inversion/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraCostoValorComponent } from '../../../componentes/grafica-costo-valor/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../../../componentes/indicadores-de-cartera/indicadores-de-cartera';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-portfolio-escritorio',
  imports: [
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraCostoValorComponent,
    IndicadoresDeCarteraComponent,
    CarteraTablaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-cartera-indicadores />
      <div
        data-responsive-charts
        class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]"
      >
        <fin-cartera-distribucion />
        <fin-cartera-costo-valor />
      </div>
      <fin-cartera-tabla />
      @if (fachada.inversionElegida()) {
        <fin-cartera-detalle data-slot="panel-lateral" />
      }
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'patrimonio-escritorio' },
})
export class PortfolioEscritorioComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
