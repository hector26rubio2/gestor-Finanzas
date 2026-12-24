import { Component } from '@angular/core';
import { PreferenciasEnColumnasComponent } from '../../../componentes/preferencias-en-columnas/preferencias-en-columnas';

@Component({
  selector: 'app-preferences-escritorio',
  imports: [PreferenciasEnColumnasComponent],
  template: '<app-preferencias-en-columnas />',
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-escritorio' },
})
export class PreferencesEscritorioComponent {}
