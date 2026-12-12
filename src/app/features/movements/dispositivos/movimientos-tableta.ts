import { AfterViewInit, Component, ElementRef, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { ChipFiltroComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { MovimientosFachada, enfocarBusquedaSiPiden } from '../movimientos-fachada';
import { MovimientosHojaFiltrosComponent } from './movimientos-hoja-filtros';
import { MovimientosListaPorDiaComponent } from './movimientos-lista-por-dia';
import { MovimientosResumenDelPeriodoComponent } from './movimientos-resumen-del-periodo';

@Component({
  selector: 'app-movimientos-tableta',
  imports: [
    HlmButton,
    IconComponent,
    ChipFiltroComponent,
    SearchFieldComponent,
    SegmentedComponent,
    TiraDePestanasDirective,
    SelectorPeriodoComponent,
    MovimientosHojaFiltrosComponent,
    MovimientosListaPorDiaComponent,
    MovimientosResumenDelPeriodoComponent,
  ],
  templateUrl: './movimientos-tableta.html',
  host: { class: 'flex min-w-0 flex-col gap-5', 'data-slot': 'movimientos-tableta' },
})
export class MovimientosTabletaComponent implements AfterViewInit {
  protected readonly f = inject(MovimientosFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }
}
