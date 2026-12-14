import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account } from '@core/state';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../../../accounts.fachada';
import { AccionesDeCuentaComponent } from '../../../componentes/acciones-de-cuenta/acciones-de-cuenta';
import { FilaDeCuentaComponent } from '../../../componentes/fila-de-cuenta/fila-de-cuenta';
import { FiltrosDeCuentasComponent } from '../../../componentes/filtros-de-cuentas/filtros-de-cuentas';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';
import { TablaDeMovimientosComponent } from '../../../componentes/tabla-de-movimientos/tabla-de-movimientos';
import { TarjetaCreditoVisualComponent } from '../../../componentes/tarjeta-credito-visual/tarjeta-credito-visual';

@Component({
  selector: 'app-accounts-escritorio',
  imports: [
    SaldoNoConfirmadoComponent,
    AccionesDeCuentaComponent,
    FilaDeCuentaComponent,
    FiltrosDeCuentasComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
    TablaDeMovimientosComponent,
    TarjetaCreditoVisualComponent,
  ],
  templateUrl: './accounts-escritorio.html',
  host: { class: 'block min-w-0', 'data-slot': 'cuentas-escritorio' },
})
export class AccountsEscritorioComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);

  protected elegir(cuenta: Account): void {
    this.fachada.selectAccount(cuenta.id, cuenta.type);
  }
}
