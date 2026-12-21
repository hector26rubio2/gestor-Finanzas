import { Component, inject, input } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ChartComponent } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { PortfolioFachada } from '../../../portfolio.fachada';

@Component({
  selector: 'app-patrimonio-tableta-composicion',
  imports: [HlmTooltip, ChartComponent, EmptyStateComponent],
  host: { class: 'block min-w-0', 'data-slot': 'distribucion' },
  template: `
    <section
      class="grid min-w-0 gap-3 rounded-card bg-card p-5 shadow-card"
      [attr.aria-label]="fachada.i18n.t('portfolio.chart.distribution')"
    >
      <h2 class="text-base font-bold">{{ fachada.i18n.t('portfolio.chart.distribution') }}</h2>
      @if (fachada.hasInvestments()) {
        <div class="grid min-w-0 items-center gap-4" [class]="enFila() ? 'grid-cols-[11rem_minmax(0,1fr)]' : ''">
          <fin-chart
            [option]="fachada.distributionCardOption()"
            [height]="enFila() ? 176 : 220"
            [ariaLabel]="fachada.i18n.t('portfolio.chart.distribution')"
          />
          <ul data-slot="porcentajes" class="grid min-w-0 divide-y divide-border">
            @for (parte of fachada.leyendaDelAnillo(); track parte.tipo) {
              <li
                class="grid min-h-11 min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-x-3 py-2 text-sm"
              >
                <span class="size-3 rounded-full" [style.background]="parte.color" aria-hidden="true"></span>
                <span class="truncate" [hlmTooltip]="parte.tipo" tabindex="0">{{ parte.tipo }}</span>
                <span class="text-sm text-muted-foreground tabular-nums">{{
                  fachada.porcentaje(parte.porcentaje)
                }}</span>
                <strong class="min-w-[6.5rem] text-end tabular-nums">{{ fachada.dinero(parte.valor) }}</strong>
              </li>
            }
          </ul>
        </div>
      } @else {
        <fin-empty icon="portfolio" [title]="fachada.i18n.t('portfolio.chart.empty')" [detail]="''" />
      }
    </section>
  `,
})
export class PatrimonioTabletaComposicionComponent {
  protected readonly fachada = inject(PortfolioFachada);
  readonly enFila = input(false);
}
