import { Component, inject } from '@angular/core';
import { PeopleFachada } from '../../../people.fachada';
import { PeopleUltraComponent } from '../../ultra/people-ultra/people-ultra';

@Component({
  selector: 'app-people-tableta',
  imports: [PeopleUltraComponent],
  template: `<app-people-ultra [compacto]="true" [orientacionTableta]="fachada.orientacion()" />`,
  host: {
    class: 'block h-full min-h-0 min-w-0 flex-1',
    'data-slot': 'personas-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
