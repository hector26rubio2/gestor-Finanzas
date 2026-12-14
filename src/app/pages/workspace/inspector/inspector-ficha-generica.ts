import { Component, inject } from '@angular/core';
import { IconoDeMovimientoComponent } from '@shared/movements';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-ficha-generica',
  imports: [IconoDeMovimientoComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-generica.html',
})
export class InspectorFichaGenericaComponent {
  readonly f = inject(InspectorFachada);
}
