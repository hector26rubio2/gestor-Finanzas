import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DetalleComponent } from '@ui/lista-y-detalle';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorDiaComponent } from './inspector-dia';
import { InspectorFachada } from './inspector.fachada';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorFichaMovimientoComponent } from './inspector-ficha-movimiento';
import { InspectorFichaPersonaComponent } from './inspector-ficha-persona';
import { InspectorHistorialInversionComponent } from './inspector-historial-inversion';
import { InspectorInversionMovilComponent } from './inspector-inversion-movil';
import { InspectorPanelCuentaComponent } from './inspector-panel-cuenta';

@Component({
  selector: 'fin-inspector',
  imports: [
    NgTemplateOutlet,
    HlmButton,
    ConfirmDialogComponent,
    DetalleComponent,
    InspectorAccionesComponent,
    InspectorDiaComponent,
    InspectorFichaGenericaComponent,
    InspectorHistorialInversionComponent,
    InspectorInversionMovilComponent,
    InspectorFichaMovimientoComponent,
    InspectorFichaPersonaComponent,
    InspectorPanelCuentaComponent,
  ],
  providers: [InspectorFachada],
  templateUrl: './inspector.html',
  host: { class: 'contents' },
})
export class InspectorComponent {
  readonly movimientoEnPanel = input(false);
  readonly cuentaEnUltra = input(false);
  readonly personaEnUltra = input(false);
  readonly f = inject(InspectorFachada);
}
