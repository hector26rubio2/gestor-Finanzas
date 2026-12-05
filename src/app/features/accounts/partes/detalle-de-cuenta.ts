import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { AccountsFachada } from '../accounts-fachada';
import { AccionesDeCuentaComponent } from './acciones-de-cuenta';
import { MovimientosDeCuentaComponent } from './movimientos-de-cuenta';

@Component({
  selector: 'fin-cuentas-detalle',
  imports: [AccionesDeCuentaComponent, MovimientosDeCuentaComponent],
  host: {
    'data-slot': 'detalle-de-cuenta',
    class: 'grid min-w-0 content-start gap-3 rounded-card border border-border bg-card p-4 shadow-card',
  },
  template: `
    @if (fachada.cuentaSeleccionada(); as cuenta) {
      <div class="grid grid-cols-2 gap-x-4 gap-y-2" [attr.aria-label]="cuenta.name" role="group">
        <div class="col-span-2 grid">
          <span class="text-xs text-muted-foreground">{{ i18n.t('form.account.type.' + cuenta.type) }}</span>
          <strong class="truncate text-lg">{{ cuenta.name }}</strong>
        </div>
        @if (cuenta.type === 'credit') {
          <div class="grid text-xs">
            <span class="text-muted-foreground">{{ i18n.t('accounts.selected.debt') }}</span>
            <b class="text-sm">{{ store.money(fachada.deudaDe(cuenta)) }}</b>
          </div>
          <div class="grid text-xs">
            <span class="text-muted-foreground">{{ i18n.t('accounts.selected.available') }}</span>
            <b class="text-sm">{{ store.money(fachada.usoDe(cuenta).disponible) }}</b>
          </div>
          <div class="col-span-2 grid text-xs">
            <span class="text-muted-foreground">{{ i18n.t('accounts.selected.cycle') }}</span>
            <b class="text-sm">{{
              i18n.t('accounts.selected.cycleDays', { cut: cuenta.cutDay ?? '—', due: cuenta.dueDay ?? '—' })
            }}</b>
          </div>
        } @else {
          <div class="col-span-2 grid text-xs">
            <span class="text-muted-foreground">{{ i18n.t('accounts.selected.balance') }}</span>
            <b class="text-sm">{{ store.money(store.balance(cuenta)) }}</b>
          </div>
        }
      </div>
      <fin-cuentas-acciones />
    } @else {
      <p class="text-sm text-muted-foreground">{{ i18n.t('accounts.detail.hint') }}</p>
    }
    <fin-cuentas-movimientos [maximo]="maximo()" />
  `,
})
export class DetalleDeCuentaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly store = inject(AppStore);
  protected readonly i18n = inject(I18nService);
  readonly maximo = input(6);
}
