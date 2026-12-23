import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTextarea } from '@spartan-ng/helm/textarea';

@Component({
  selector: 'app-inspector-historial-persona',
  imports: [NgTemplateOutlet, HlmButton, HlmTextarea],
  host: { class: 'contents' },
  templateUrl: './inspector-historial-persona.html',
})
export class InspectorHistorialPersonaComponent {
  readonly f = inject(InspectorFachada);
  readonly colapsable = input(false);
}
