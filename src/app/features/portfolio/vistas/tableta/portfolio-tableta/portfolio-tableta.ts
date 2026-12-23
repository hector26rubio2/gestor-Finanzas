import { Component, inject } from '@angular/core';
import { PortfolioFachada } from '../../../portfolio.fachada';
import { PortfolioUltraComponent } from '../../ultra/portfolio-ultra/portfolio-ultra';

@Component({
  selector: 'app-portfolio-tableta',
  imports: [PortfolioUltraComponent],
  template: '<app-portfolio-ultra [compacto]="true" [orientacionTableta]="fachada.orientacion()" />',
  host: {
    class: 'block h-full min-h-0 min-w-0 flex-1',
    'data-slot': 'patrimonio-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
})
export class PortfolioTabletaComponent {
  protected readonly fachada = inject(PortfolioFachada);
}
