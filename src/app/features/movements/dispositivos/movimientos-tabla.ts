import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CeldaDescripcionComponent, CeldaImporteComponent } from '@shared/movements';
import { ChipEstadoComponent } from '@ui/chips';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { SkeletonComponent } from '@ui/skeleton';
import { UiSelectComponent } from '@ui/select';
import { TableZoneComponent } from '@ui/table-zone';
import { MovimientosFachada } from '../movimientos-fachada';

@Component({
  selector: 'app-movimientos-tabla',
  imports: [
    FormsModule,
    CeldaDescripcionComponent,
    CeldaImporteComponent,
    ChipEstadoComponent,
    DataTableComponent,
    FinTableCellDirective,
    SelectorPeriodoComponent,
    SkeletonComponent,
    UiSelectComponent,
    TableZoneComponent,
  ],
  templateUrl: './movimientos-tabla.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'movimientos-tabla' },
})
export class MovimientosTablaComponent {
  protected readonly f = inject(MovimientosFachada);
}
