import { Component, inject } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-dia',
  imports: [CompromisosListaComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-dia.html',
})
export class InspectorDiaComponent {
  readonly f = inject(InspectorFachada);
}
