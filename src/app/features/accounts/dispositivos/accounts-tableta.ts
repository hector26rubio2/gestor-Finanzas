import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { Account, AppStore, CAPABILITIES } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { Pantalla } from '@ui/pantalla';
import { SaldoNoConfirmadoComponent } from '@ui/saldo-no-confirmado';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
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
    NgTemplateOutlet,
    CarruselPaginasComponent,
    PaginaDirective,
    HojaComponent,
    SaldoNoConfirmadoComponent,
    TarjetaDestacadaComponent,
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
  private readonly store = inject(AppStore);
  private readonly capacidades = inject(CAPABILITIES);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');
  protected readonly detalleAbierto = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.capacidades.allows(P.cuentas.crear)
        ? {
            icono: 'more',
            etiqueta: this.i18n.t('workspace.actions.more'),
            ejecutar: () => undefined,
            tour: 'cuentas-nueva',
            opciones: [
              {
                icono: 'plus',
                etiqueta: this.i18n.t('workspace.actions.newAccount'),
                ejecutar: () => this.store.form.set({ kind: 'account' }),
              },
              {
                icono: 'plus',
                etiqueta: this.i18n.t('form.movement.account.addCard'),
                ejecutar: () => this.store.form.set({ kind: 'account', accountType: 'credit' }),
              },
            ],
          }
        : null,
    );
  }

  protected elegir(cuenta: Account): void {
    this.fachada.elegirCuenta(cuenta.id);
    if (!this.horizontal()) this.detalleAbierto.set(this.fachada.selectedAccountFilter() === cuenta.id);
  }
}
