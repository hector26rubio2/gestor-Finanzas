import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { FORMULARIO_DE_MOVIMIENTO } from './formulario-de-movimiento.token';

@Component({
  selector: 'fin-movement-form-tableta-acciones',
  imports: [HlmButton, IconComponent],
  host: { class: 'contents' },
  templateUrl: './movement-form-tableta-acciones.html',
})
export class MovementFormTabletaAccionesComponent {
  protected readonly f = inject(FORMULARIO_DE_MOVIMIENTO);
  readonly horizontal = input(false);
}
