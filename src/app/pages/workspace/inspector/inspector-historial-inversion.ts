import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-historial-inversion',
  imports: [HlmButton, NgTemplateOutlet],
  host: { class: 'contents' },
  templateUrl: './inspector-historial-inversion.html',
})
export class InspectorHistorialInversionComponent {
  readonly f = inject(InspectorFachada);
}
