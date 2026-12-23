import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PortfolioEscritorioComponent } from './vistas/escritorio/portfolio-escritorio/portfolio-escritorio';
import { PortfolioMovilComponent } from './vistas/movil/portfolio-movil/portfolio-movil';
import { PortfolioTabletaComponent } from './vistas/tableta/portfolio-tableta/portfolio-tableta';
import { PortfolioUltraComponent } from './vistas/ultra/portfolio-ultra/portfolio-ultra';
import { PortfolioFachada } from './portfolio.fachada';

@Component({
  selector: 'app-portfolio-tab',
  imports: [
    HlmButton,
    PortfolioMovilComponent,
    PortfolioTabletaComponent,
    PortfolioEscritorioComponent,
    PortfolioUltraComponent,
  ],
  providers: [PortfolioFachada],
  template: `
    @if (fachada.errorDeInversiones()) {
      <section
        class="grid min-w-0 justify-items-start gap-2 rounded-card border border-border bg-card p-4"
        data-slot="patrimonio-inversiones-no-disponibles"
      >
        <div role="status">
          <h2 class="text-base font-semibold">{{ fachada.i18n.t('portfolio.investmentsLoadError') }}</h2>
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.investmentsLoadErrorHint') }}</p>
        </div>
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11"
          [disabled]="fachada.cargando()"
          (click)="fachada.reintentarInversiones()"
        >
          {{ fachada.i18n.t('table.error.retry') }}
        </button>
      </section>
    } @else {
      @if (fachada.puedeCrearPrimeraInversion()) {
        <section
          class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-2"
          data-slot="patrimonio-primera-inversion"
        >
          <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('portfolio.emptyFirstInvestment') }}</p>
          <button hlmBtn type="button" class="min-h-11" (click)="fachada.crearInversion()">
            {{ fachada.i18n.t('portfolio.createFirstInvestment') }}
          </button>
        </section>
      }
      @switch (pantalla.dispositivo()) {
        @case ('movil') {
          @defer (on immediate) {
            <app-portfolio-movil />
          }
        }
        @case ('tableta') {
          @defer (on immediate) {
            <app-portfolio-tableta />
          }
        }
        @case ('escritorio') {
          @defer (on immediate) {
            <app-portfolio-escritorio />
          }
        }
        @case ('ultra') {
          @defer (on immediate) {
            <app-portfolio-ultra />
          }
        }
      }
    }
  `,
  host: {
    class: TAB_PAGE_HOST_CLASS,
    '[class.overflow-y-hidden]': "pantalla.dispositivo() === 'tableta'",
    '[class.overflow-y-auto]': "pantalla.dispositivo() !== 'tableta'",
  },
})
export class PortfolioTabComponent {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(PortfolioFachada);
}
