import { Component, inject } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-dia',
  imports: [CompromisosListaComponent, InspectorAccionesComponent, InspectorFichaGenericaComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-dia.html',
})
export class InspectorDiaComponent {
  readonly f = inject(InspectorFachada);
}
