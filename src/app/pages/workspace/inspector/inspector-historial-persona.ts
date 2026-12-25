import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { FechaHoraPipe } from '@shared/utils/fecha-hora.pipe';

@Component({
  selector: 'app-inspector-historial-persona',
  imports: [FechaHoraPipe, NgTemplateOutlet, HlmButton, HlmTextarea],
  host: { class: 'contents' },
  templateUrl: './inspector-historial-persona.html',
})
export class InspectorHistorialPersonaComponent {
  readonly f = inject(InspectorFachada);
  readonly colapsable = input(false);
}
