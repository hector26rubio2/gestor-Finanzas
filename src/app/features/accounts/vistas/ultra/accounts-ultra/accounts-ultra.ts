import { Component, inject } from '@angular/core';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { AnalisisDeCuentasComponent } from '../../../componentes/analisis-de-cuentas/analisis-de-cuentas';
import { BarraDeCuentasComponent } from '../../../componentes/barra-de-cuentas/barra-de-cuentas';
import { CifrasDeCuentasComponent } from '../../../componentes/cifras-de-cuentas/cifras-de-cuentas';
import { ContextoDeCuentasComponent } from '../../../componentes/contexto-de-cuentas/contexto-de-cuentas';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { ListaDeCuentasComponent } from '../../../componentes/lista-de-cuentas/lista-de-cuentas';

@Component({
  selector: 'app-accounts-ultra',
  imports: [
    AnalisisDeCuentasComponent,
    BarraDeCuentasComponent,
    CifrasDeCuentasComponent,
    ContextoDeCuentasComponent,
    CuentasDetalleComponent,
    ListaDeCuentasComponent,
    SaldoNoConfirmadoComponent,
  ],
  template: `
    <fin-saldo-no-confirmado />
    <app-cifras-de-cuentas />
    <app-barra-de-cuentas />
    <div class="grid min-w-0 grid-cols-[minmax(20rem,1fr)_minmax(0,2.2fr)_minmax(24rem,1.3fr)] items-start gap-4">
      <app-lista-de-cuentas [conSeleccion]="true" (elegir)="fachada.elegirEnHorizontal($event)" />
      <app-cuentas-detalle data-slot="zona-detalle" />
      <div class="grid min-w-0 gap-4">
        <app-contexto-de-cuentas />
        <app-analisis-de-cuentas />
      </div>
    </div>
  `,
  host: { class: 'grid min-w-0 content-start gap-4 pb-8', 'data-slot': 'cuentas-ultra' },
})
export class AccountsUltraComponent {
  protected readonly fachada = inject(AccountsFachada);
}
