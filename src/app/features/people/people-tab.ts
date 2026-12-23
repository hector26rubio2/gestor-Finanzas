import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PeopleEscritorioComponent } from './vistas/escritorio/people-escritorio/people-escritorio';
import { PeopleMovilComponent } from './vistas/movil/people-movil/people-movil';
import { PeopleTabletaComponent } from './vistas/tableta/people-tableta/people-tableta';
import { PeopleUltraComponent } from './vistas/ultra/people-ultra/people-ultra';
import { PeopleFachada } from './people.fachada';

@Component({
  selector: 'app-people-tab',
  imports: [PeopleMovilComponent, PeopleTabletaComponent, PeopleEscritorioComponent, PeopleUltraComponent],
  providers: [PeopleFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-people-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-people-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-people-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-people-ultra />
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
export class PeopleTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
