import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { SaldoNoConfirmadoComponent } from '@ui/saldo-no-confirmado';
import { AccountsFachada } from '../accounts-fachada';
import { DetalleDeCuentaComponent } from '../partes/detalle-de-cuenta';
import { FilaDeCuentaComponent } from '../partes/fila-de-cuenta';
import { FiltrosDeCuentasComponent } from '../partes/filtros-de-cuentas';
import { GraficaDeFlujoComponent } from '../partes/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { TarjetaCreditoVisualComponent } from '../partes/tarjeta-credito-visual';

@Component({
  selector: 'app-accounts-tableta',
  imports: [
    CarruselPaginasComponent,
    PaginaDirective,
    SaldoNoConfirmadoComponent,
    DetalleDeCuentaComponent,
    FilaDeCuentaComponent,
    FiltrosDeCuentasComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
    TarjetaCreditoVisualComponent,
  ],
  templateUrl: './accounts-tableta.html',
  host: { class: 'block min-w-0', 'data-slot': 'cuentas-tableta' },
})
export class AccountsTabletaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);

  protected elegir(cuenta: Account): void {
    this.fachada.elegirCuenta(cuenta.id);
  }
}
