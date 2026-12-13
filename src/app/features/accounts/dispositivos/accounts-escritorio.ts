import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account } from '@core/state';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../accounts-fachada';
import { AccionesDeCuentaComponent } from '../partes/acciones-de-cuenta';
import { FilaDeCuentaComponent } from '../partes/fila-de-cuenta';
import { FiltrosDeCuentasComponent } from '../partes/filtros-de-cuentas';
import { GraficaDeFlujoComponent } from '../partes/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { TablaDeMovimientosComponent } from '../partes/tabla-de-movimientos';
import { TarjetaCreditoVisualComponent } from '../partes/tarjeta-credito-visual';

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
