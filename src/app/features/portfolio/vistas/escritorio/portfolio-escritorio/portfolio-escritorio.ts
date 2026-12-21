import { Component } from '@angular/core';
import { PortfolioUltraComponent } from '../../ultra/portfolio-ultra/portfolio-ultra';

@Component({
  selector: 'app-portfolio-escritorio',
  imports: [PortfolioUltraComponent],
  template: '<app-portfolio-ultra [compacto]="true" />',
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'patrimonio-escritorio' },
})
export class PortfolioEscritorioComponent {}
