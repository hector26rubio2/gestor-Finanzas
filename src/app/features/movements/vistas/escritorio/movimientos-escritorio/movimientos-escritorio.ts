import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { Component, ElementRef, afterRenderEffect, computed, inject, input, signal, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon/icon';
import { IndicadorComponent } from '@ui/indicador';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovementsFachada } from '../../../movements.fachada';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { MovimientosBotonFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-boton-filtros';
import { MovimientosDetalleComponent } from '../../../componentes/movimientos-detalle/movimientos-detalle';
import { MovimientosResumenComponent } from '../../../componentes/movimientos-resumen/movimientos-resumen';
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
    CarruselPaginasComponent,
    PaginaDirective,
    SelectorPeriodoComponent,
    FormsModule,
    UiSelectComponent,
    MovimientosBotonFiltrosComponent,
    MovimientosDetalleComponent,
    MovimientosResumenComponent,
    MovimientosTablaComponent,
  ],
  templateUrl: './movimientos-escritorio.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 gap-4', 'data-slot': 'movimientos-escritorio' },
})
export class MovimientosEscritorioComponent {
  readonly conContexto = input(true);

  private readonly rielIndicadores = viewChild<ElementRef<HTMLElement>>('rielIndicadores');
  private readonly anchoDelRiel = signal(0);
  protected readonly kpisPorVista = computed(() => {
    const ancho = this.anchoDelRiel();
    if (ancho >= 7 * 145 + 6 * 12) return 7;
    return Math.max(1, Math.min(7, Math.floor((ancho - 72 + 12) / (145 + 12))));
  });

  constructor() {
    afterRenderEffect((limpiar) => {
      const riel = this.rielIndicadores()?.nativeElement;
      if (!riel) return;
      const medir = () => this.anchoDelRiel.set(riel.clientWidth);
      medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(medir);
      observador.observe(riel);
      limpiar(() => observador.disconnect());
    });
  }

  protected readonly f = inject(MovementsFachada);
}
