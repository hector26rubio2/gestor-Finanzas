import { Component, inject } from '@angular/core';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorHistorialInversionComponent } from './inspector-historial-inversion';
import { InspectorInversionMovilComponent } from './inspector-inversion-movil';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-ficha-inversion',
  imports: [
    InspectorAccionesComponent,
    InspectorFichaGenericaComponent,
    InspectorHistorialInversionComponent,
    InspectorInversionMovilComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-inversion.html',
})
export class InspectorFichaInversionComponent {
  protected readonly f = inject(InspectorFachada);
}
