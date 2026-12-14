import { Component, inject } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-desglose',
  imports: [],
  host: { class: 'contents' },
  templateUrl: './inspector-desglose.html',
})
export class InspectorDesgloseComponent {
  readonly f = inject(InspectorFachada);
}
