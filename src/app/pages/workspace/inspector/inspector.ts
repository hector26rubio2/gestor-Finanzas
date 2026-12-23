import { NgTemplateOutlet } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { PresentadorDeCompromisos } from '@shared/compromisos';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DetalleComponent } from '@ui/lista-y-detalle';
import { InspectorDiaComponent } from './inspector-dia';
import { InspectorFachada } from './inspector.fachada';
import { InspectorFichaInversionComponent } from './inspector-ficha-inversion';
import { InspectorFichaMovimientoComponent } from './inspector-ficha-movimiento';
import { InspectorFichaPersonaComponent } from './inspector-ficha-persona';
import { InspectorPanelCuentaComponent } from './inspector-panel-cuenta';

@Component({
  selector: 'fin-inspector',
  imports: [
    NgTemplateOutlet,
    HlmButton,
    ConfirmDialogComponent,
    DetalleComponent,
    InspectorDiaComponent,
    InspectorFichaInversionComponent,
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
  readonly inspectorTabletaCompacto = input(false);
  readonly personaEnUltra = input(false);
  readonly f = inject(InspectorFachada);
  protected readonly compactoDePendientes = inject(PresentadorDeCompromisos).inspectorCompactoDePendientes;
}
