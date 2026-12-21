import { Component } from '@angular/core';
import { PreferencesUltraComponent } from '../../ultra/preferences-ultra/preferences-ultra';

@Component({
  selector: 'app-preferences-escritorio',
  imports: [PreferencesUltraComponent],
  template: '<app-preferences-ultra [compacto]="true" />',
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'preferencias-escritorio' },
})
export class PreferencesEscritorioComponent {}
