import { Component, inject } from '@angular/core';
import { MovementsFachada } from '../../movements.fachada';

@Component({
  selector: 'app-movimientos-flujo-de-cuentas',
  host: { class: 'contents' },
  template: `
    @if (f.flujoDeCuentas(); as flujo) {
      <section
        class="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 rounded-card border border-border bg-card px-4 py-2"
        data-slot="flujo-de-cuentas"
        [attr.aria-label]="f.i18n.t('movements.cashFlow.label')"
        [attr.aria-busy]="f.flujoDeCuentasCargando()"
      >
        <h3 class="text-xs font-semibold text-muted-foreground">{{ f.i18n.t('movements.cashFlow.label') }}</h3>
        <dl class="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1 text-sm" aria-live="polite">
          <div class="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.in') }}</dt>
            <dd class="font-semibold tabular-nums" data-slot="entradas-de-cuentas">
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.entradas) }}
            </dd>
          </div>
          <div class="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.out') }}</dt>
            <dd class="font-semibold tabular-nums" data-slot="salidas-de-cuentas">
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.salidas) }}
            </dd>
          </div>
          <div class="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <dt class="text-muted-foreground">{{ f.i18n.t('movements.cashFlow.net') }}</dt>
            <dd class="font-semibold tabular-nums" data-slot="neto-de-cuentas">
              {{ f.flujoDeCuentasCargando() ? '—' : f.dinero(flujo.neto) }}
            </dd>
          </div>
        </dl>
      </section>
    }
  `,
})
export class MovimientosFlujoDeCuentasComponent {
  protected readonly f = inject(MovementsFachada);
}
