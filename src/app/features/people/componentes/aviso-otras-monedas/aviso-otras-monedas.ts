import { Component, inject } from '@angular/core';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-personas-aviso-monedas',
  host: { class: 'block min-w-0' },
  template: `
    @if (fachada.otrasMonedas().length) {
      <div
        role="note"
        data-testid="aviso-otras-monedas"
        class="rounded-card border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm"
      >
        <p class="font-medium">{{ fachada.i18n.t('people.otherCurrencies.notice') }}</p>
        <ul class="mt-1 grid gap-0.5 text-xs">
          @for (saldo of fachada.otrasMonedas(); track saldo.currency) {
            <li>
              {{
                fachada.i18n.t('people.otherCurrencies.line', {
                  currency: saldo.currency,
                  owed: fachada.importe(saldo.owed, saldo.currency),
                  owing: fachada.importe(saldo.owing, saldo.currency),
                })
              }}
            </li>
          }
        </ul>
      </div>
    }
  `,
})
export class AvisoOtrasMonedasComponent {
  protected readonly fachada = inject(PeopleFachada);
}
