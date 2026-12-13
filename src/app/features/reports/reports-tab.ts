import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { ReportsEscritorioComponent } from './dispositivos/reports-escritorio';
import { ReportsMovilComponent } from './dispositivos/reports-movil';
import { ReportsTabletaComponent } from './dispositivos/reports-tableta';
import { ReportsUltraComponent } from './dispositivos/reports-ultra';
import { ReportsFachada } from './reports-fachada';

@Component({
  selector: 'app-reports-tab',
  imports: [ReportsMovilComponent, ReportsTabletaComponent, ReportsEscritorioComponent, ReportsUltraComponent],
  providers: [ReportsFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-reports-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-reports-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-reports-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-reports-ultra />
        }
      }
    }
  `,
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto max-[599.98px]:overflow-x-hidden` },
})
export class ReportsTabComponent {
  protected readonly pantalla = inject(Pantalla);
  private readonly fachada = inject(ReportsFachada);
}
