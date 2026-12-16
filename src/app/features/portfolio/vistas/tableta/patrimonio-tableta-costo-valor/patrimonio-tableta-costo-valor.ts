import { Component, inject } from '@angular/core';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-patrimonio-tableta-costo-valor',
  imports: [EmptyStateComponent, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'costo-valor' },
  template: `
    <section
      class="grid min-w-0 content-start gap-3 rounded-card bg-card p-5 shadow-card"
      [attr.aria-label]="fachada.i18n.t('portfolio.chart.costValue')"
    >
      <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.chart.costValue') }}</h2>
      @if (fachada.bloquesDeCostoValor().length && fachada.hasInvestments()) {
        <ul class="grid min-w-0 gap-3">
          @for (bloque of fachada.bloquesDeCostoValor(); track bloque.id) {
            <li data-slot="bloque-costo-valor" class="grid min-w-0 gap-1.5">
              <div class="flex min-w-0 items-center justify-between gap-2">
                <strong class="whitespace-normal [overflow-wrap:anywhere] text-base" [attr.title]="bloque.nombre">{{
                  bloque.nombre
                }}</strong>
                <span
                  class="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold tabular-nums"
                  [class]="bloque.clase"
                >
                  @if (bloque.icono; as icono) {
                    <fin-icon [name]="icono" class="[--icon-size:14px]" />
                  }
                  {{ bloque.variacion }}
                </span>
              </div>
              <div class="grid gap-1" aria-hidden="true">
                <span class="h-2 rounded-full bg-muted-foreground/40" [style.width.%]="bloque.anchoCosto"></span>
                <span class="h-2 rounded-full bg-primary" [style.width.%]="bloque.anchoValor"></span>
              </div>
              <p class="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-sm text-muted-foreground tabular-nums">
                <span class="whitespace-normal [overflow-wrap:anywhere]">{{ bloque.costo }}</span>
                <span aria-hidden="true">→</span>
                <strong class="whitespace-normal [overflow-wrap:anywhere] text-foreground">{{ bloque.valor }}</strong>
              </p>
            </li>
          }
        </ul>
      } @else {
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class PatrimonioTabletaCostoValorComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
