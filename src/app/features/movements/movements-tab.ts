import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { ImportarMovimientosComponent } from './importar/importar-movimientos';
import { MovimientosEscritorioComponent } from './vistas/escritorio/movimientos-escritorio/movimientos-escritorio';
import { MovimientosMovilComponent } from './vistas/movil/movimientos-movil/movimientos-movil';
import { MovimientosTabletaComponent } from './vistas/tableta/movimientos-tableta/movimientos-tableta';
import { MovimientosUltraComponent } from './vistas/ultra/movimientos-ultra/movimientos-ultra';
import { MovementsFachada } from './movements.fachada';

@Component({
  selector: 'app-movements-tab',
  imports: [
    ImportarMovimientosComponent,
    MovimientosMovilComponent,
    MovimientosTabletaComponent,
    MovimientosEscritorioComponent,
    MovimientosUltraComponent,
  ],
  providers: [MovementsFachada],
  template: `
    @switch (pantalla.dispositivo()) {
      @case ('movil') {
        @defer (on immediate) {
          <app-movimientos-movil />
        }
      }
      @case ('tableta') {
        @defer (on immediate) {
          <app-movimientos-tableta />
        }
      }
      @case ('escritorio') {
        @defer (on immediate) {
          <app-movimientos-escritorio [filtrosPlegables]="true" [periodoEnResumen]="true" [adaptado]="true" />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-movimientos-ultra />
        }
      }
    }
    @if (fachada.importarAbierto() && fachada.puedeImportar()) {
      <fin-importar-movimientos (cerrado)="fachada.importarAbierto.set(false)" />
    }
  `,
  host: { class: TAB_PAGE_HOST_CLASS, 'data-slot': 'movimientos' },
})
export class MovementsTabComponent {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(MovementsFachada);
  actualizacionBloqueada() {
    return this.fachada.cargando();
  }
  actualizarPanel() {
    return this.fachada.actualizarPagina();
  }
}
