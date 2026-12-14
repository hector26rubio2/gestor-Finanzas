import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { AccountsFachada } from '../../../accounts.fachada';
import { CuentasDetalleComponent } from '../../../componentes/cuentas-detalle/cuentas-detalle';
import { CuentasListaComponent } from '../../../componentes/cuentas-lista/cuentas-lista';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';

@Component({
  selector: 'app-accounts-escritorio',
  imports: [
    SaldoNoConfirmadoComponent,
    TarjetaDestacadaComponent,
    CuentasDetalleComponent,
    CuentasListaComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
  ],
  templateUrl: './accounts-escritorio.html',
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'cuentas-escritorio' },
})
export class AccountsEscritorioComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
}
