import { Component, inject } from '@angular/core';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { AnalisisDeCuentasComponent } from '../../../componentes/analisis-de-cuentas/analisis-de-cuentas';
import { BarraDeCuentasComponent } from '../../../componentes/barra-de-cuentas/barra-de-cuentas';
import { CifrasDeCuentasComponent } from '../../../componentes/cifras-de-cuentas/cifras-de-cuentas';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { ListaDeCuentasComponent } from '../../../componentes/lista-de-cuentas/lista-de-cuentas';

@Component({
  selector: 'app-accounts-escritorio',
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
    <div class="grid min-w-0 grid-cols-[minmax(17rem,1fr)_minmax(0,2fr)] items-start gap-3.5">
      <div class="grid min-w-0 gap-3.5">
        <app-lista-de-cuentas [conSeleccion]="true" (elegir)="fachada.elegirEnHorizontal($event)" />
      </div>
      <div class="grid min-w-0 gap-3.5" data-slot="zona-detalle">
        <app-cuentas-detalle />
        <app-analisis-de-cuentas />
      </div>
    </div>
  `,
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-8', 'data-slot': 'cuentas-escritorio' },
})
export class AccountsEscritorioComponent {
  protected readonly fachada = inject(AccountsFachada);
}
