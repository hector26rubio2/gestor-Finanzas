import { AfterViewInit, Component, ElementRef, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { MovimientosFachada, enfocarBusquedaSiPiden } from '../movimientos-fachada';
import { MovimientosHojaFiltrosComponent } from './movimientos-hoja-filtros';
import { MovimientosListaMovilComponent } from './movimientos-lista-movil';

@Component({
  selector: 'app-movimientos-movil',
  imports: [
    HlmButton,
    ChipFiltroComponent,
    IconComponent,
    SearchFieldComponent,
    SelectorPeriodoComponent,
    TiraDePestanasDirective,
    MovimientosHojaFiltrosComponent,
    MovimientosListaMovilComponent,
  ],
  templateUrl: './movimientos-movil.html',
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'movimientos-movil' },
})
export class MovimientosMovilComponent implements AfterViewInit {
  protected readonly f = inject(MovimientosFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }
}
