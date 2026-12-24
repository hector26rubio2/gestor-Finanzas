import { Component, inject } from '@angular/core';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { AnalisisDeCuentasComponent } from '../../../componentes/analisis-de-cuentas/analisis-de-cuentas';
import { BarraDeCuentasComponent } from '../../../componentes/barra-de-cuentas/barra-de-cuentas';
import { CifrasDeCuentasComponent } from '../../../componentes/cifras-de-cuentas/cifras-de-cuentas';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { ListaDeCuentasComponent } from '../../../componentes/lista-de-cuentas/lista-de-cuentas';

@Component({
  selector: 'app-accounts-tableta',
  imports: [
    AnalisisDeCuentasComponent,
    BarraDeCuentasComponent,
    CifrasDeCuentasComponent,
    CuentasDetalleComponent,
    ListaDeCuentasComponent,
    SaldoNoConfirmadoComponent,
  ],
  template: `
    <fin-saldo-no-confirmado />
    <app-cifras-de-cuentas />
    <app-barra-de-cuentas />
    @if (fachada.horizontal()) {
      <div
        class="grid min-w-0 grid-cols-[minmax(17rem,21.5rem)_minmax(0,1fr)] items-start gap-3.5"
        data-slot="cuentas-horizontal"
      >
        <app-lista-de-cuentas [conSeleccion]="true" (elegir)="fachada.elegirEnHorizontal($event)" />
        <app-cuentas-detalle data-slot="zona-detalle" />
      </div>
    } @else {
      <app-lista-de-cuentas [enCuadricula]="true" (elegir)="fachada.verDetalle($event)" />
    }
    <app-analisis-de-cuentas />
  `,
  host: {
    class: 'grid min-w-0 content-start gap-3.5 pb-8',
    'data-slot': 'cuentas-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
})
export class AccountsTabletaComponent {
  protected readonly fachada = inject(AccountsFachada);
}
