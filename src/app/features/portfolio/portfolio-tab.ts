import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PortfolioEscritorioComponent } from './vistas/escritorio/portfolio-escritorio/portfolio-escritorio';
import { PortfolioMovilComponent } from './vistas/movil/portfolio-movil/portfolio-movil';
import { PortfolioTabletaComponent } from './vistas/tableta/portfolio-tableta/portfolio-tableta';
import { PortfolioUltraComponent } from './vistas/ultra/portfolio-ultra/portfolio-ultra';
import { PortfolioFachada } from './portfolio.fachada';

@Component({
  selector: 'app-portfolio-tab',
  imports: [PortfolioMovilComponent, PortfolioTabletaComponent, PortfolioEscritorioComponent, PortfolioUltraComponent],
  providers: [PortfolioFachada],
  template: `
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
  `,
  host: {
    class: TAB_PAGE_HOST_CLASS,
    '[class.overflow-y-hidden]': "pantalla.dispositivo() === 'tableta'",
    '[class.overflow-y-auto]': "pantalla.dispositivo() !== 'tableta'",
  },
})
export class PortfolioTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
