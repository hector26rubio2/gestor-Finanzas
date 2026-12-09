import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PortfolioEscritorioComponent } from './dispositivos/portfolio-escritorio';
import { PortfolioMovilComponent } from './dispositivos/portfolio-movil';
import { PortfolioTabletaComponent } from './dispositivos/portfolio-tableta';
import { PortfolioUltraComponent } from './dispositivos/portfolio-ultra';
import { PortfolioFachada } from './portfolio-fachada';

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
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto` },
})
export class PortfolioTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
