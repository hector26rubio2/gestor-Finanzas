import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { AccountsFachada } from '../../accounts.fachada';

@Component({
  selector: 'fin-cuentas-acciones',
  imports: [HlmButton],
  host: { 'data-slot': 'acciones-de-cuenta', class: 'flex flex-wrap gap-2' },
  template: `
    @if (fachada.cuentaSeleccionada(); as cuenta) {
      @if (cuenta.type === 'credit' && fachada.puedePagar()) {
        <button
          hlmBtn
          size="sm"
          type="button"
          class="min-h-11"
          data-tour="cuentas-abono"
          (click)="fachada.registrarAbono(cuenta.id)"
        >
          {{ i18n.t('accounts.selected.payment') }}
        </button>
      }
      <button hlmBtn variant="outline" size="sm" type="button" class="min-h-11" (click)="fachada.verDetalle(cuenta)">
        {{ i18n.t('accounts.selected.detail') }}<span class="sr-only"> · {{ cuenta.name }}</span>
      </button>
      <button hlmBtn variant="ghost" size="sm" type="button" class="min-h-11" (click)="fachada.filterByAccount('all')">
        {{ i18n.t('accounts.cards.allChip') }}
      </button>
    }
  `,
})
export class AccionesDeCuentaComponent {
  protected readonly fachada = inject(AccountsFachada);
  protected readonly i18n = inject(I18nService);
}
