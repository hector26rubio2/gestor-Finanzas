import { Component, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { DashboardFachada } from './dashboard-fachada';
import { InicioEscritorioComponent } from './dispositivos/inicio-escritorio';
import { InicioMovilComponent } from './dispositivos/inicio-movil';
import { InicioTabletaComponent } from './dispositivos/inicio-tableta';
import { InicioUltraComponent } from './dispositivos/inicio-ultra';
import { DashboardPeriodo } from './periodo/dashboard-periodo';

@Component({
  providers: [DashboardPeriodo, DashboardFachada],
  imports: [InicioMovilComponent, InicioTabletaComponent, InicioEscritorioComponent, InicioUltraComponent],
  host: { class: 'block w-full min-w-0', 'data-page': 'dashboard' },
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <fin-inicio-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <fin-inicio-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <fin-inicio-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <fin-inicio-ultra />
        }
      }
    }
  `,
})
export class DashboardComponent {
  readonly pantalla = inject(Pantalla);
  readonly fachada = inject(DashboardFachada);
}
