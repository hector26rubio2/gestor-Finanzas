import { Component, inject } from '@angular/core';
import { CifrasDeCarteraComponent } from '../../../componentes/cifras-de-cartera/cifras-de-cartera';
import { CostoContraValorComponent } from '../../../componentes/costo-contra-valor/costo-contra-valor';
import { CarteraDetalleComponent } from '../../../componentes/detalle-de-inversion/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraEvolucionComponent } from '../../../componentes/grafica-evolucion/grafica-evolucion';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-portfolio-tableta',
  imports: [
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraEvolucionComponent,
    CarteraTablaComponent,
    CifrasDeCarteraComponent,
    CostoContraValorComponent,
  ],
  template: `
    <app-cifras-de-cartera />
    @if (fachada.horizontal()) {
      <div class="grid min-w-0 items-start gap-3.5 min-[1000px]:grid-cols-[minmax(15rem,19rem)_minmax(0,1fr)]">
        <div class="grid min-w-0 grid-cols-2 gap-3.5 min-[1000px]:grid-cols-1">
          <fin-cartera-distribucion [alto]="150" />
          <app-costo-contra-valor />
        </div>
        <div class="grid min-w-0 gap-3.5" data-slot="zona-detalle">
          <fin-cartera-tabla />
          <fin-cartera-detalle />
        </div>
      </div>
    } @else {
      <div class="grid min-w-0 grid-cols-2 gap-3.5">
        <fin-cartera-distribucion />
        <app-costo-contra-valor />
      </div>
      <fin-cartera-tabla />
    }
    <fin-cartera-evolucion [alto]="240" />
  `,
  host: {
    class: 'grid min-w-0 content-start gap-3.5 pb-8',
    'data-slot': 'patrimonio-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
