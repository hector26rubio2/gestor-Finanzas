import { Component, inject } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { SkeletonComponent } from '@ui/skeleton';
import { TableZoneComponent } from '@ui/table-zone';
import { MovementsFachada } from '../../movements.fachada';
import { AgruparMovimientosComponent } from '../agrupar-movimientos';

@Component({
  selector: 'app-movimientos-tabla',
  imports: [
    AgruparMovimientosComponent,
    HlmTooltip,
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    SkeletonComponent,
    TableZoneComponent,
  ],
  templateUrl: './tabla-de-movimientos.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'movimientos-tabla' },
})
export class MovimientosTablaComponent {
  protected readonly f = inject(MovementsFachada);
}
