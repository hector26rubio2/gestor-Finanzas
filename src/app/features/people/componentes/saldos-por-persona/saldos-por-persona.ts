import { Component, inject } from '@angular/core';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { PeopleFachada } from '../../people.fachada';

@Component({
  selector: 'fin-saldos-por-persona',
  imports: [BarraDeAvanceComponent],
  host: {
    class: 'block min-w-0 rounded-card bg-card p-4 shadow-card',
    'data-slot': 'grafica-de-saldos',
    '[class.invisible]': 'fachada.cargando()',
  },
  template: `
    <h2 class="text-base font-bold">{{ fachada.i18n.t('people.chart.balances') }}</h2>
    <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('people.chart.balancesHint') }}</p>
    <ul class="mt-3 grid gap-3.5">
      @for (saldo of fachada.saldosPorPersona(); track saldo.clave) {
        <li class="grid gap-1.5">
          <span class="flex items-baseline justify-between gap-3 text-sm">
            <span class="min-w-0 font-semibold wrap-anywhere">{{ saldo.nombre }}</span>
            <strong class="shrink-0 tabular-nums" [class]="saldo.valor < 0 ? 'text-destructive' : 'text-success'">{{
              fachada.conSigno(saldo.valor)
            }}</strong>
          </span>
          <fin-barra-de-avance
            [porcentaje]="saldo.porcentaje"
            [nivel]="saldo.valor < 0 ? 'excedido' : 'ok'"
            [etiqueta]="saldo.nombre + ': ' + fachada.conSigno(saldo.valor)"
          />
        </li>
      } @empty {
        <li class="py-4 text-center text-sm text-muted-foreground">{{ fachada.i18n.t('people.chart.empty') }}</li>
      }
    </ul>
  `,
})
export class SaldosPorPersonaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
