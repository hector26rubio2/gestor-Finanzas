import { Component } from '@angular/core';
import { PersonasEnZonasComponent } from '../../../componentes/personas-en-zonas/personas-en-zonas';

@Component({
  selector: 'app-people-escritorio',
  imports: [PersonasEnZonasComponent],
  template: `<fin-personas-en-zonas />`,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'personas-escritorio' },
})
export class PeopleEscritorioComponent {}
