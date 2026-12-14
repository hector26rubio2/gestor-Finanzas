import { Component, inject } from '@angular/core';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-extracto',
  imports: [],
  host: { class: 'contents' },
  templateUrl: './inspector-extracto.html',
})
export class InspectorExtractoComponent {
  readonly f = inject(InspectorFachada);
}
