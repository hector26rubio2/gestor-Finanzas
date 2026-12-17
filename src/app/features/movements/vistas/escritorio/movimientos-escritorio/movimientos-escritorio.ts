import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { Component, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { IndicadorComponent } from '@ui/indicador';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-filtros';
import { MovimientosTablaComponent } from '../../../componentes/tabla-de-movimientos/tabla-de-movimientos';

@Component({
  selector: 'app-movimientos-escritorio',
  imports: [
    MovimientosCompromisosComponent,
    HlmButton,
    IconComponent,
    IndicadorComponent,
    MovimientosFiltrosComponent,
    MovimientosTablaComponent,
  ],
  templateUrl: './movimientos-escritorio.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3', 'data-slot': 'movimientos-escritorio' },
})
export class MovimientosEscritorioComponent {
  protected readonly mostrarFiltros = signal(true);
  protected readonly f = inject(MovementsFachada);
}
