import { Component } from '@angular/core';
import { PeopleUltraComponent } from '../../ultra/people-ultra/people-ultra';

@Component({
  selector: 'app-people-escritorio',
  imports: [PeopleUltraComponent],
  template: `<app-people-ultra [compacto]="true" />`,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'personas-escritorio' },
})
export class PeopleEscritorioComponent {}
