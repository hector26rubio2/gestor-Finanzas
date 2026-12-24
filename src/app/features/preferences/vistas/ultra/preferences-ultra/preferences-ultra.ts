import { Component } from '@angular/core';
import { PreferenciasEnColumnasComponent } from '../../../componentes/preferencias-en-columnas/preferencias-en-columnas';

@Component({
  selector: 'app-preferences-ultra',
  imports: [PreferenciasEnColumnasComponent],
  template: '<app-preferencias-en-columnas />',
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-ultra' },
})
export class PreferencesUltraComponent {}
