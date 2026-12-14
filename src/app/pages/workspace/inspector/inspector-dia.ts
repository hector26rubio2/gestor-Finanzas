import { Component, inject } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-dia',
  imports: [],
  host: { class: 'contents' },
  templateUrl: './inspector-dia.html',
})
export class InspectorDiaComponent {
  readonly f = inject(InspectorFachada);
}
