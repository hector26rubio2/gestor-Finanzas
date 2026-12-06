import { Component, inject } from '@angular/core';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { TableZoneComponent } from '@ui/table-zone';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { AccountsFachada } from '../accounts-fachada';

@Component({
  selector: 'fin-cuentas-tabla',
  imports: [
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    TableZoneComponent,
    ZonaDeCargaComponent,
  ],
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
          recordarColumnas="cuentas-movimientos"
          (pinnedChange)="fachada.book.pinned.set($event); fachada.book.loadMovementPage(1)"
        >
          <ng-template finCell="description" let-fila>
            <fin-celda-descripcion
              [descripcion]="fila.description"
              [categoria]="fila.category"
              [icono]="fila.categoryIcon"
              [color]="fila.categoryColor"
            />
          </ng-template>
          <ng-template finCell="category" let-fila>
            <fin-chip-estado tono="info">{{ fila.category }}</fin-chip-estado>
          </ng-template>
          <ng-template finCell="amount" let-fila>
            <fin-celda-importe [texto]="fila.tipo === 'neutro' ? fila.amount : fila.amountAbs" [tipo]="fila.tipo" />
          </ng-template>
          <ng-template finCell="status" let-fila>
            <fin-chip-estado [tono]="fila.raw.status === 'pending' ? 'aviso' : 'exito'">{{
              fila.status
            }}</fin-chip-estado>
          </ng-template>
        </fin-table>
      </fin-zona-de-carga>
    </fin-table-zone>
  `,
})
export class TablaDeMovimientosComponent {
  protected readonly fachada = inject(AccountsFachada);
}
