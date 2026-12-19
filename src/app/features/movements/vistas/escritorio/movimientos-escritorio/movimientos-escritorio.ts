import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { Component, inject, input, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { IndicadorComponent } from '@ui/indicador';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-filtros';
import { MovimientosTablaComponent } from '../../../componentes/tabla-de-movimientos/tabla-de-movimientos';

import { MovimientosFlujoDeCuentasComponent } from '../../../componentes/movimientos-flujo-de-cuentas/movimientos-flujo-de-cuentas';

@Component({
  selector: 'app-movimientos-escritorio',
  imports: [
    MovimientosFlujoDeCuentasComponent,
    MovimientosCompromisosComponent,
    HlmButton,
    IconComponent,
    IndicadorComponent,
    SelectorPeriodoComponent,
    MovimientosFiltrosComponent,
    MovimientosTablaComponent,
  ],
  templateUrl: './movimientos-escritorio.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3', 'data-slot': 'movimientos-escritorio' },
})
export class MovimientosEscritorioComponent {
  readonly filtrosPlegables = input(false);
  readonly periodoEnResumen = input(false);
  protected readonly mostrarFiltros = signal(true);

  protected plegarFiltros(reabrir: HTMLElement): void {
    this.mostrarFiltros.set(false);
    reabrir.focus({ preventScroll: true });
  }
  protected readonly f = inject(MovementsFachada);
}
