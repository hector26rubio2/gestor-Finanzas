import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import type { Account } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { SearchFieldComponent } from '@ui/search-field';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../../../accounts.fachada';
import { CarruselDeCuentasComponent } from '../../../componentes/carrusel-de-cuentas/carrusel-de-cuentas';
import { GraficaDeFlujoComponent } from '../../../componentes/grafica-de-flujo/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';

const UMBRAL_PARA_BUSCAR = 6;

@Component({
  selector: 'app-accounts-movil',
  imports: [
    FormsModule,
    HlmButton,
    CarruselPaginasComponent,
    PaginaDirective,
    HojaComponent,
    IconComponent,
    SaldoNoConfirmadoComponent,
    SearchFieldComponent,
    TarjetaDestacadaComponent,
    UiSelectComponent,
    CarruselDeCuentasComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
  ],
  templateUrl: './accounts-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'cuentas-movil' },
})
export class AccountsMovilComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly hojaDeFiltros = signal(false);
  protected readonly hayMuchas = computed(
    () => this.fachada.cantidadDeCuentas() > UMBRAL_PARA_BUSCAR || !!this.fachada.accountQuery(),
  );

  protected crear(accountType?: Account['type']): void {
    this.fachada.crearCuenta(accountType);
  }
}
