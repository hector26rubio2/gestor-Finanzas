import { Component } from '@angular/core';
import { BalanceDelPatrimonioComponent } from '../../../componentes/balance-del-patrimonio/balance-del-patrimonio';
import { CifrasDeCarteraComponent } from '../../../componentes/cifras-de-cartera/cifras-de-cartera';
import { CostoContraValorComponent } from '../../../componentes/costo-contra-valor/costo-contra-valor';
import { CarteraDetalleComponent } from '../../../componentes/detalle-de-inversion/detalle-de-inversion';
import { CarteraDistribucionComponent } from '../../../componentes/distribucion/distribucion';
import { CarteraEvolucionComponent } from '../../../componentes/grafica-evolucion/grafica-evolucion';
import { CarteraTablaComponent } from '../../../componentes/tabla-de-inversiones/tabla-de-inversiones';
import { ValorizacionesRecientesComponent } from '../../../componentes/valorizaciones-recientes/valorizaciones-recientes';

@Component({
  selector: 'app-portfolio-ultra',
  imports: [
    BalanceDelPatrimonioComponent,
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
    <div
      class="grid min-w-0 grid-cols-[minmax(18rem,1fr)_minmax(0,2.2fr)_minmax(18rem,1.1fr)_minmax(18rem,1.1fr)] items-start gap-4"
    >
      <div class="grid min-w-0 gap-4">
        <fin-cartera-distribucion />
        <app-balance-del-patrimonio />
      </div>
      <div class="grid min-w-0 gap-4">
        <fin-cartera-tabla />
        <fin-cartera-evolucion [alto]="300" />
      </div>
      <app-costo-contra-valor />
      <div class="grid min-w-0 gap-4" data-slot="zona-detalle">
        <fin-cartera-detalle />
        <app-valorizaciones-recientes />
      </div>
    </div>
  `,
  host: { class: 'grid min-w-0 content-start gap-4 pb-8', 'data-slot': 'patrimonio-ultra' },
})
export class PortfolioUltraComponent {}
