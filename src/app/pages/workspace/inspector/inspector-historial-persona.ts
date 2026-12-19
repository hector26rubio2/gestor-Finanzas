import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-historial-persona',
  imports: [NgTemplateOutlet],
  host: { class: 'contents' },
  templateUrl: './inspector-historial-persona.html',
})
export class InspectorHistorialPersonaComponent {
  readonly f = inject(InspectorFachada);
  readonly colapsable = input(false);
}
