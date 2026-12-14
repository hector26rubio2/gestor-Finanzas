import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DetalleComponent } from '@ui/lista-y-detalle';
import { InspectorAbonoComponent } from './inspector-abono';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorDesgloseComponent } from './inspector-desglose';
import { InspectorDiaComponent } from './inspector-dia';
import { InspectorFachada } from './inspector.fachada';
import { InspectorFichaCuentaComponent } from './inspector-ficha-cuenta';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorHistorialInversionComponent } from './inspector-historial-inversion';
import { InspectorHistorialPersonaComponent } from './inspector-historial-persona';
import { InspectorInversionMovilComponent } from './inspector-inversion-movil';
import { InspectorRecientesComponent } from './inspector-recientes';

@Component({
  selector: 'fin-inspector',
  imports: [
    NgTemplateOutlet,
    HlmButton,
    ConfirmDialogComponent,
    DetalleComponent,
    InspectorAbonoComponent,
    InspectorAccionesComponent,
    InspectorDesgloseComponent,
    InspectorDiaComponent,
    InspectorFichaCuentaComponent,
    InspectorFichaGenericaComponent,
    InspectorHistorialInversionComponent,
    InspectorHistorialPersonaComponent,
    InspectorInversionMovilComponent,
    InspectorRecientesComponent,
  ],
  providers: [InspectorFachada],
  templateUrl: './inspector.html',
  host: { class: 'contents' },
})
export class InspectorComponent {
  readonly f = inject(InspectorFachada);
}
