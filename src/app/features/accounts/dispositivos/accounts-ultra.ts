import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account } from '@core/state';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { AccountsFachada } from '../accounts-fachada';
import { DetalleDeCuentaComponent } from '../partes/detalle-de-cuenta';
import { FilaDeCuentaComponent } from '../partes/fila-de-cuenta';
import { FiltrosDeCuentasComponent } from '../partes/filtros-de-cuentas';
import { GraficaDeFlujoComponent } from '../partes/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { TablaDeMovimientosComponent } from '../partes/tabla-de-movimientos';
import { TarjetaCreditoVisualComponent } from '../partes/tarjeta-credito-visual';

@Component({
  selector: 'app-accounts-ultra',
  imports: [
    PanelDerechoComponent,
    PanelSeccionComponent,
    SaldoNoConfirmadoComponent,
    DetalleDeCuentaComponent,
    FilaDeCuentaComponent,
    FiltrosDeCuentasComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
    TablaDeMovimientosComponent,
    TarjetaCreditoVisualComponent,
  ],
  templateUrl: './accounts-ultra.html',
  host: { class: 'flex min-w-0 shrink-0 items-start gap-4', 'data-slot': 'cuentas-ultra' },
})
export class AccountsUltraComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);

  protected elegir(cuenta: Account): void {
    this.fachada.elegirCuenta(cuenta.id);
  }
}
