import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { Account, AppStore, CAPABILITIES } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { EmptyStateComponent } from '@ui/empty-state/empty-state';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SaldoNoConfirmadoComponent } from '@ui/saldo-no-confirmado';
import { SearchFieldComponent } from '@ui/search-field';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { UiSelectComponent } from '@ui/select';
import { AccountsFachada } from '../accounts-fachada';
import { FilaDeCuentaComponent } from '../partes/fila-de-cuenta';
import { GraficaDeFlujoComponent } from '../partes/grafica-de-flujo';
import { GraficaDeSaldosComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { TarjetaCreditoVisualComponent } from '../partes/tarjeta-credito-visual';

const UMBRAL_PARA_BUSCAR = 6;

@Component({
  selector: 'app-accounts-movil',
  imports: [
    FormsModule,
    HlmButton,
    CarruselPaginasComponent,
    PaginaDirective,
    EmptyStateComponent,
    EncabezadoSeccionComponent,
    HojaComponent,
    IconComponent,
    SaldoNoConfirmadoComponent,
    SearchFieldComponent,
    TarjetaDestacadaComponent,
    UiSelectComponent,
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
  private readonly capacidades = inject(CAPABILITIES);
  protected readonly hojaDeFiltros = signal(false);
  protected readonly puedeCrear = computed(() => this.capacidades.allows(P.cuentas.crear));
  protected readonly hayMuchas = computed(
    () => this.store.data().accounts.length > UMBRAL_PARA_BUSCAR || !!this.fachada.accountQuery(),
  );

  constructor() {
    ponerAccionDeCabecera(() =>
      this.puedeCrear()
        ? { icono: 'plus', etiqueta: this.i18n.t('workspace.actions.newAccount'), ejecutar: () => this.crear() }
        : null,
    );
  }

  protected crear(accountType?: Account['type']): void {
    this.store.form.set({ kind: 'account', accountType });
  }
}
