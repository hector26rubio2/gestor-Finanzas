import { Component, inject } from '@angular/core';
import { CarteraDetalleComponent } from '../partes/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../partes/distribucion';
import { CarteraCostoValorComponent } from '../partes/grafica-costo-valor';
import { IndicadoresDeCarteraComponent } from '../partes/indicadores-de-cartera';
import { CarteraTablaComponent } from '../partes/tabla-de-inversiones';
import { PortfolioFachada } from '../portfolio-fachada';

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
    <div class="grid min-w-0 gap-4 pb-4" data-slot="terminal">
      <fin-cartera-indicadores />
      <div
        data-responsive-charts
        class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,4fr)_minmax(0,5fr)_minmax(0,3fr)]"
      >
        <fin-cartera-distribucion />
        <fin-cartera-costo-valor />
        <fin-cartera-detalle data-slot="panel-lateral" />
      </div>
      <fin-cartera-tabla />
    </div>
  `,
  host: { class: 'block min-w-0 flex-1', 'data-slot': 'patrimonio-ultra' },
})
export class PortfolioUltraComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
