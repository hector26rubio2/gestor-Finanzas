import { Component, inject } from '@angular/core';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { Pantalla } from '@ui/pantalla';
import { ImportarMovimientosComponent } from './importar/importar-movimientos';
import { MovimientosEscritorioComponent } from './dispositivos/movimientos-escritorio';
import { MovimientosMovilComponent } from './dispositivos/movimientos-movil';
import { MovimientosTabletaComponent } from './dispositivos/movimientos-tableta';
import { MovimientosUltraComponent } from './dispositivos/movimientos-ultra';
import { MovimientosFachada } from './movimientos-fachada';

@Component({
  selector: 'app-movements-tab',
  imports: [
    ImportarMovimientosComponent,
    MovimientosMovilComponent,
    MovimientosTabletaComponent,
    MovimientosEscritorioComponent,
    MovimientosUltraComponent,
  ],
  providers: [MovimientosFachada],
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
          <app-movimientos-escritorio />
        }
      }
      @case ('ultra') {
        @defer (on immediate) {
          <app-movimientos-ultra />
        }
      }
    }
    @if (fachada.importarAbierto()) {
      <fin-importar-movimientos (cerrado)="fachada.importarAbierto.set(false)" />
    }
  `,
  host: { class: TAB_PAGE_HOST_CLASS, 'data-slot': 'movimientos' },
})
export class MovementsTabComponent {
  protected readonly pantalla = inject(Pantalla);
  protected readonly fachada = inject(MovimientosFachada);
}
