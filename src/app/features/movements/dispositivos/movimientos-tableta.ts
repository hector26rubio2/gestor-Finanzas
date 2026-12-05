import { AfterViewInit, Component, ElementRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChipFiltroComponent } from '@ui/chips';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { UiSelectComponent } from '@ui/select';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovimientosFachada, enfocarBusquedaSiPiden } from '../movimientos-fachada';
import { MovimientosListaPorDiaComponent } from './movimientos-lista-por-dia';
import { MovimientosResumenDelPeriodoComponent } from './movimientos-resumen-del-periodo';

@Component({
  selector: 'app-movimientos-tableta',
  imports: [
    FormsModule,
    ChipFiltroComponent,
    SearchFieldComponent,
    SegmentedComponent,
    UiSelectComponent,
    SelectorPeriodoComponent,
    MovimientosListaPorDiaComponent,
    MovimientosResumenDelPeriodoComponent,
  ],
  templateUrl: './movimientos-tableta.html',
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'movimientos-tableta' },
})
export class MovimientosTabletaComponent implements AfterViewInit {
  protected readonly f = inject(MovimientosFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }
}
