import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { SearchFieldComponent } from '@ui/search-field';
import { UiSelectComponent } from '@ui/select';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { AccountsFachada } from '../../../accounts.fachada';
import { IndicadoresDeCuentasComponent } from '../../../componentes/indicadores-de-cuentas/indicadores-de-cuentas';
import { CuentasTabletaDetalleComponent } from '../cuentas-tableta-detalle/cuentas-tableta-detalle';
import { CuentasTabletaListaComponent } from '../cuentas-tableta-lista/cuentas-tableta-lista';
import { CuentasTabletaTarjetaComponent } from '../cuentas-tableta-tarjeta/cuentas-tableta-tarjeta';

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
  host: {
    class: 'min-w-0',
    '[class]': "fachada.horizontal() ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'cuentas-tableta',
  },
})
export class AccountsTabletaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');

  constructor() {
    effect(() => {
      if (this.fachada.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }
}
