import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SaldoNoConfirmadoComponent } from '@ui/saldo-no-confirmado';
import { SearchFieldComponent } from '@ui/search-field';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../accounts-fachada';
import { DetalleDeCuentaComponent } from '../partes/detalle-de-cuenta';
import { FilaDeCuentaComponent } from '../partes/fila-de-cuenta';
import { GraficaDeFlujoComponent } from '../partes/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { TarjetaCreditoVisualComponent } from '../partes/tarjeta-credito-visual';

const CUENTAS_POR_PAGINA = 3;
const PAGINAS_DE_INDICADORES = [0, 2, 4] as const;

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
    DetalleDeCuentaComponent,
    FilaDeCuentaComponent,
    GraficaDeFlujoComponent,
    GraficaDeSaldosComponent,
    IndicadoresDeCuentasComponent,
    TarjetaCreditoVisualComponent,
  ],
  templateUrl: './accounts-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'cuentas-movil' },
})
export class AccountsMovilComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  protected readonly hojaDeFiltros = signal(false);
  protected readonly indicadores = PAGINAS_DE_INDICADORES;
  protected readonly paginasDeCuentas = computed(() => {
    const cuentas = this.fachada.cuentasListadas();
    return Array.from({ length: Math.ceil(cuentas.length / CUENTAS_POR_PAGINA) }, (_, indice) =>
      cuentas.slice(indice * CUENTAS_POR_PAGINA, (indice + 1) * CUENTAS_POR_PAGINA),
    );
  });
  protected readonly etiquetasDeCuentas = computed(() => this.paginasDeCuentas().map((_, indice) => `${indice + 1}`));
}
