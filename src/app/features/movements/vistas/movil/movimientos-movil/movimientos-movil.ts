import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { AfterViewInit, Component, ElementRef, computed, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SelectorPeriodoComponent } from '@ui/selector-periodo';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { MovementsFachada, enfocarBusquedaSiPiden } from '../../../movements.fachada';
import { MovimientosHojaFiltrosComponent } from '../../../componentes/movimientos-hoja-filtros/movimientos-hoja-filtros';
import { MovimientosListaMovilComponent } from '../movimientos-lista-movil/movimientos-lista-movil';

import { MovimientosFlujoDeCuentasComponent } from '../../../componentes/movimientos-flujo-de-cuentas/movimientos-flujo-de-cuentas';

@Component({
  selector: 'app-movimientos-movil',
  imports: [
    HlmTooltip,
    MovimientosFlujoDeCuentasComponent,
    MovimientosCompromisosComponent,
    HlmButton,
    ChipFiltroComponent,
    IconComponent,
    SearchFieldComponent,
    SelectorPeriodoComponent,
    MovimientosHojaFiltrosComponent,
    MovimientosListaMovilComponent,
  ],
  templateUrl: './movimientos-movil.html',
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'movimientos-movil' },
})
export class MovimientosMovilComponent implements AfterViewInit {
  protected readonly f = inject(MovementsFachada);
  protected readonly tipos = computed(() => this.f.opcionesDeTipo().filter((opcion) => opcion.value !== 'todos'));
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }

  protected alternarTipo(tipo: string): void {
    this.f.elegirTipo(this.f.tipoElegido() === tipo ? 'todos' : tipo);
  }
}
