import { Component, computed, inject, input } from '@angular/core';
import { AppStore } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-extracto',
  imports: [HlmButton, HlmPopoverImports],
  host: { class: 'contents' },
  templateUrl: './inspector-extracto.html',
})
export class InspectorExtractoComponent {
  readonly f = inject(InspectorFachada);
  readonly compacto = input(false);
  private readonly store = inject(AppStore);
  readonly botones = computed(() =>
    this.f.selectedAccount()?.dualCurrency
      ? [
          { moneda: 'COP' as const, etiqueta: 'workspace.statement.breakdownCop' },
          { moneda: 'USD' as const, etiqueta: 'workspace.statement.breakdownUsd' },
        ]
      : [{ moneda: null, etiqueta: 'workspace.statement.breakdown' }],
  );

  numeroDeCambio(valor: string): string {
    return new Intl.NumberFormat(this.store.preferences().locale, { maximumFractionDigits: 8 }).format(Number(valor));
  }

  tasaDeFila(valor: number): string {
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'percent',
      maximumFractionDigits: 4,
    }).format(valor);
  }

  importeDeFila(valor: number, moneda?: string | null): string {
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'currency',
      currency: moneda ?? this.f.selectedAccount()?.currency ?? 'COP',
      currencyDisplay: 'symbol',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(valor);
  }
}
