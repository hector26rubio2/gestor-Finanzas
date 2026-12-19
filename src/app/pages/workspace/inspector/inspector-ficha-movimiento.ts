import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorDesgloseComponent } from './inspector-desglose';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-ficha-movimiento',
  imports: [HlmButton, InspectorAccionesComponent, InspectorDesgloseComponent, InspectorFichaGenericaComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-movimiento.html',
})
export class InspectorFichaMovimientoComponent {
  protected readonly f = inject(InspectorFachada);
}
