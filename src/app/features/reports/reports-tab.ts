import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { ReportsEscritorioComponent } from './vistas/escritorio/reports-escritorio/reports-escritorio';
import { ReportsMovilComponent } from './vistas/movil/reports-movil/reports-movil';
import { ReportsTabletaComponent } from './vistas/tableta/reports-tableta/reports-tableta';
import { ReportsUltraComponent } from './vistas/ultra/reports-ultra/reports-ultra';
import { ReportsFachada } from './reports.fachada';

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
  host: {
    class: `${TAB_PAGE_HOST_CLASS} max-[599.98px]:overflow-x-hidden`,
    '[class.overflow-y-auto]': "pantalla.dispositivo() === 'movil' || pantalla.dispositivo() === 'tableta'",
    '[class.overflow-hidden]': "pantalla.dispositivo() === 'escritorio' || pantalla.dispositivo() === 'ultra'",
  },
})
export class ReportsTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
