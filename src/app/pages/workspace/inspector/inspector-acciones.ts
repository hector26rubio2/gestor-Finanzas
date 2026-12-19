import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-acciones',
  imports: [HlmButton, IconComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-acciones.html',
})
export class InspectorAccionesComponent {
  readonly movimientosDeCuenta = input(false);
  readonly prestamosDePersona = input(false);
  readonly f = inject(InspectorFachada);
}
