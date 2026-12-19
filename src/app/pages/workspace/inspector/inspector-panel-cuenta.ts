import { Component, inject, input } from '@angular/core';
import { InspectorAbonoComponent } from './inspector-abono';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorFichaCuentaComponent } from './inspector-ficha-cuenta';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorRecientesComponent } from './inspector-recientes';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-panel-cuenta',
  imports: [
    InspectorAbonoComponent,
    InspectorAccionesComponent,
    InspectorFichaCuentaComponent,
    InspectorFichaGenericaComponent,
    InspectorRecientesComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-panel-cuenta.html',
})
export class InspectorPanelCuentaComponent {
  readonly ultra = input.required<boolean>();
  protected readonly f = inject(InspectorFachada);
}
