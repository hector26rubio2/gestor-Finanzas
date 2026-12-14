import { Component, input } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';

@Component({
  selector: 'app-admin-grid',
  imports: [ZonaDeCargaComponent],
  host: {
    class:
      'flex min-h-0 min-w-0 flex-col [height:max(24rem,calc(100dvh-17rem))] min-[600px]:max-[1199px]:[height:max(28rem,calc(100dvh-19rem))] max-[599.98px]:h-auto max-[599.98px]:max-h-[calc(100dvh-15rem)] [&_fin-table]:rounded-none [&_fin-table]:border-0 [&_footer_fin-select]:min-w-28 max-[599.98px]:[&_[data-testid=table-scroll]]:p-0 max-[599.98px]:[&_tbody]:gap-0 max-[599.98px]:[&_tbody>tr]:rounded-none max-[599.98px]:[&_tbody>tr]:border-x-0 max-[599.98px]:[&_tbody>tr]:border-t-0 max-[599.98px]:[&_tbody>tr]:border-b max-[599.98px]:[&_tbody>tr:last-child]:border-b-0',
  },
  template: `
    <fin-zona-de-carga
      class="flex min-h-0 flex-1 flex-col"
      tipo="tabla"
      [cargando]="cargando()"
      [hayDatos]="hayDatos()"
      [filas]="filas()"
      [columnas]="columnas()"
      [vacioEnContenido]="true"
    >
      <ng-content />
    </fin-zona-de-carga>
  `,
})
export class AdminGridComponent {
  readonly cargando = input(false);
  readonly hayDatos = input(true);
  readonly filas = input(8);
  readonly columnas = input(5);
}
