import { Component } from '@angular/core';
import { CifrasDeCarteraComponent } from '../../../componentes/cifras-de-cartera/cifras-de-cartera';
import { CostoContraValorComponent } from '../../../componentes/costo-contra-valor/costo-contra-valor';
import { CarteraDetalleComponent } from '../../../componentes/detalle-de-inversion/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraEvolucionComponent } from '../../../componentes/grafica-evolucion/grafica-evolucion';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';
import { ValorizacionesRecientesComponent } from '../../../componentes/valorizaciones-recientes/valorizaciones-recientes';

@Component({
  selector: 'app-portfolio-escritorio',
  imports: [
    CarteraDetalleComponent,
    CarteraDistribucionComponent,
    CarteraEvolucionComponent,
    CarteraTablaComponent,
    CifrasDeCarteraComponent,
    CostoContraValorComponent,
    ValorizacionesRecientesComponent,
  ],
  template: `
    <app-cifras-de-cartera />
    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(18rem,21rem)] items-start gap-3.5">
      <div class="grid min-w-0 gap-3.5">
        <fin-cartera-tabla />
        <div class="grid min-w-0 grid-cols-2 gap-3.5">
          <fin-cartera-distribucion />
          <app-costo-contra-valor />
        </div>
        <fin-cartera-evolucion [alto]="240" />
      </div>
      <div class="grid min-w-0 gap-3.5" data-slot="zona-detalle">
        <fin-cartera-detalle />
        <app-valorizaciones-recientes />
      </div>
    </div>
  `,
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-8', 'data-slot': 'patrimonio-escritorio' },
})
export class PortfolioEscritorioComponent {}
