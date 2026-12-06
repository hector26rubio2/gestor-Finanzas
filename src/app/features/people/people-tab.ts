import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { PeopleEscritorioComponent } from './dispositivos/people-escritorio';
import { PeopleMovilComponent } from './dispositivos/people-movil';
import { PeopleTabletaComponent } from './dispositivos/people-tableta';
import { PeopleUltraComponent } from './dispositivos/people-ultra';
import { PeopleFachada } from './people-fachada';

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
  host: { class: `${TAB_PAGE_HOST_CLASS} overflow-y-auto` },
})
export class PeopleTabComponent {
  protected readonly pantalla = inject(Pantalla);
}
