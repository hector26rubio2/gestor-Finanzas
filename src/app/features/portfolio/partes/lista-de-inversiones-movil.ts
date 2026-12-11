import { Component, inject, input, output } from '@angular/core';
import type { Investment } from '@core/state';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../portfolio-fachada';

@Component({
  selector: 'fin-cartera-lista-movil',
  imports: [EmptyStateComponent, IconComponent],
  host: { class: 'grid min-w-0 gap-2', 'data-slot': 'lista-de-inversiones' },
  template: `
    <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.section.investments') }}</h2>
    @if (fachada.inversiones().length) {
      <ul class="divide-y divide-border overflow-hidden rounded-card bg-card px-1 shadow-card">
        @for (inversion of fachada.inversiones(); track inversion.id) {
          <li>
            <button
              type="button"
              data-slot="fila-de-inversion"
              class="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              [class.bg-accent]="inversion.id === seleccionadaId()"
              [attr.aria-current]="inversion.id === seleccionadaId() ? 'true' : null"
              (click)="elegir.emit(inversion)"
            >
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <fin-icon name="trendUp" class="[--icon-size:20px]" />
              </span>
              <span class="grid min-w-0 flex-1">
                <strong class="line-clamp-2 text-sm [overflow-wrap:anywhere]">{{ inversion.name }}</strong>
                <small class="truncate text-xs text-muted-foreground">{{ inversion.type }}</small>
              </span>
              <span class="grid shrink-0 justify-items-end">
                <strong class="text-sm tabular-nums">{{
                  fachada.store.money(inversion.value, inversion.currency)
                }}</strong>
                <small
                  class="text-xs font-semibold tabular-nums"
                  [class.text-success]="inversion.value > inversion.cost"
                  [class.text-destructive]="inversion.value < inversion.cost"
                  [class.text-muted-foreground]="inversion.value === inversion.cost"
                  >{{ fachada.rendimientoDe(inversion.value, inversion.cost) }}</small
                >
              </span>
              <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
            </button>
          </li>
        }
      </ul>
    } @else {
      <div class="rounded-card bg-card shadow-card">
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      </div>
    }
  `,
})
export class CarteraListaMovilComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly seleccionadaId = input<string | null>(null);
  readonly elegir = output<Investment>();
}
