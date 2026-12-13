import { Component, ElementRef, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { Account, AppStore, CAPABILITIES } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { AccountsFachada } from '../accounts-fachada';
import { IndicadoresDeCuentasComponent } from '../partes/indicadores-de-cuentas';
import { CuentasTabletaDetalleComponent } from './tableta/cuentas-tableta-detalle';
import { CuentasTabletaListaComponent } from './tableta/cuentas-tableta-lista';
import { agruparCuentasPorTipo, idVigenteDeCuenta } from './tableta/cuentas-tableta-logica';
import { CuentasTabletaTarjetaComponent } from './tableta/cuentas-tableta-tarjeta';

@Component({
  selector: 'app-accounts-tableta',
  imports: [
    FormsModule,
    SaldoNoConfirmadoComponent,
    SearchFieldComponent,
    TarjetaDestacadaComponent,
    UiSelectComponent,
    IndicadoresDeCuentasComponent,
    CuentasTabletaDetalleComponent,
    CuentasTabletaListaComponent,
    CuentasTabletaTarjetaComponent,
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
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly panelAbierto = signal(false);
  protected readonly grupos = computed(() =>
    agruparCuentasPorTipo(this.fachada.filteredAccounts(), (cuenta) => this.fachada.store.balance(cuenta)),
  );
  protected readonly elegida = computed(() => {
    const id = this.fachada.selectedAccountFilter();
    return id === 'all' ? null : id;
  });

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
    effect(() => {
      if (!this.horizontal()) return;
      const id = idVigenteDeCuenta(
        this.fachada.filteredAccounts().map((cuenta) => cuenta.id),
        this.elegida(),
      );
      if (id !== null && id !== this.elegida()) untracked(() => this.fachada.filterByAccount(id));
    });
    effect(() => {
      if (this.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }

  protected elegirEnHorizontal(cuenta: Account): void {
    if (this.elegida() !== cuenta.id) this.seleccionar(cuenta);
  }

  protected elegirEnVertical(cuenta: Account): void {
    this.seleccionar(cuenta);
    this.panelAbierto.set(true);
  }

  private seleccionar(cuenta: Account): void {
    this.fachada.filterByAccount(cuenta.id);
    this.store.cardPaymentMode.set(false);
  }

  protected cerrarPanel(): void {
    this.panelAbierto.set(false);
    this.fachada.filterByAccount('all');
  }
}
