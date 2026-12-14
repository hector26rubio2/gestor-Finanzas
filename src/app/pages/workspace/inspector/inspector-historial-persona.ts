import { Component, inject } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-historial-persona',
  imports: [],
  host: { class: 'contents' },
  templateUrl: './inspector-historial-persona.html',
})
export class InspectorHistorialPersonaComponent {
  readonly f = inject(InspectorFachada);
}
