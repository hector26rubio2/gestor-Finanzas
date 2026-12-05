import { Component, inject } from '@angular/core';
import { DataTableComponent } from '@ui/data-table';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { AccountsFachada } from '../accounts-fachada';

@Component({
  selector: 'fin-cuentas-tabla',
  imports: [DataTableComponent, TableZoneComponent, ZonaDeCargaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-col' },
  template: `
    <fin-table-zone data-tour="cuentas-tabla" class="min-h-[360px]">
      <fin-zona-de-carga
        class="flex min-w-0 flex-1 flex-col"
        tipo="tabla"
        [filas]="6"
        [columnas]="6"
        [cargando]="fachada.cargandoMovimientos()"
        [hayDatos]="fachada.book.movementRows().length > 0"
        [vacioEnContenido]="true"
      >
        <fin-table
          [columns]="fachada.book.movementColumns()"
          [rows]="fachada.book.movementRows()"
          [pageSize]="fachada.store.remoteMovementSize()"
          [totalRows]="fachada.store.remoteMovementTotal()"
          [remotePage]="fachada.store.remoteMovementPage()"
          (pageSizeChange)="fachada.book.changeMovementPageSize($event)"
          (pageChange)="fachada.book.loadMovementPage($event)"
          (rowSelected)="fachada.book.inspectMovement($event)"
          [toolbar]="true"
          (pinnedChange)="fachada.book.pinned.set($event); fachada.book.loadMovementPage(1)"
        />
      </fin-zona-de-carga>
    </fin-table-zone>
  `,
})
export class TablaDeMovimientosComponent {
  protected readonly fachada = inject(AccountsFachada);
}
