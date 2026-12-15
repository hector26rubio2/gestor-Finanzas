import { Component } from '@angular/core';
import { PersonasEnZonasComponent } from '../../../componentes/personas-en-zonas/personas-en-zonas';

@Component({
  selector: 'app-people-ultra',
  imports: [PersonasEnZonasComponent],
  template: `<fin-personas-en-zonas proporcion="amplia" />`,
  host: { class: 'block h-full min-h-0 min-w-0 flex-1', 'data-slot': 'personas-ultra' },
})
export class PeopleUltraComponent {}
