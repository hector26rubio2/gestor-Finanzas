import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { IndicadorComponent } from '@ui/indicador';
import { MovimientosFachada } from '../movimientos-fachada';
import { MovimientosTablaComponent } from './movimientos-tabla';

@Component({
  selector: 'app-movimientos-escritorio',
  imports: [HlmButton, IconComponent, IndicadorComponent, MovimientosTablaComponent],
  templateUrl: './movimientos-escritorio.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3', 'data-slot': 'movimientos-escritorio' },
})
export class MovimientosEscritorioComponent {
  protected readonly f = inject(MovimientosFachada);
}
