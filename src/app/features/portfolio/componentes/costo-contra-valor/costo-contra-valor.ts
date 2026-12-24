import { Component, inject } from '@angular/core';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../../portfolio.fachada';

@Component({
  selector: 'app-costo-contra-valor',
  imports: [EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'costo-valor' },
  template: `
    <section
      class="grid h-full min-w-0 content-start gap-3 rounded-card bg-card p-4 shadow-card"
      [attr.aria-label]="i18n.t('portfolio.chart.costValue')"
    >
      <h2 class="text-base font-bold">{{ i18n.t('portfolio.chart.costValue') }}</h2>
      @if (fachada.bloquesDeCostoValor().length && fachada.hasInvestments()) {
        <p class="flex gap-4 text-xs text-muted-foreground">
          <span class="flex items-center gap-1.5"
            ><span class="size-2 rounded-full bg-primary" aria-hidden="true"></span
            >{{ i18n.t('portfolio.column.value') }}</span
          >
          <span class="flex items-center gap-1.5"
            ><span class="size-2 rounded-full bg-muted-foreground/50" aria-hidden="true"></span
            >{{ i18n.t('portfolio.column.cost') }}</span
          >
        </p>
        <ul class="m-0 grid min-w-0 list-none gap-3.5 p-0">
          @for (bloque of fachada.bloquesDeCostoValor(); track bloque.id) {
            <li data-slot="bloque-costo-valor" class="grid min-w-0 gap-1.5">
              <div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 text-sm">
                <strong class="min-w-0 wrap-anywhere">{{ bloque.nombre }}</strong>
                <strong class="tabular-nums">{{ bloque.valor }}</strong>
              </div>
              <div class="grid gap-1" aria-hidden="true">
                <span class="h-1.5 rounded-full bg-primary" [style.width.%]="bloque.anchoValor"></span>
                <span class="h-1.5 rounded-full bg-muted-foreground/50" [style.width.%]="bloque.anchoCosto"></span>
              </div>
              <div class="flex flex-wrap justify-between gap-x-2 text-xs text-muted-foreground tabular-nums">
                <span>{{ i18n.t('portfolio.column.cost') }} {{ bloque.costo }}</span>
                <span class="font-semibold" [class]="bloque.clase">{{ bloque.variacion }}</span>
              </div>
            </li>
          }
        </ul>
      } @else {
        <fin-empty icon="portfolio" [title]="i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class CostoContraValorComponent {
  protected readonly fachada = inject(PortfolioFachada);
  protected readonly i18n = this.fachada.i18n;
}
