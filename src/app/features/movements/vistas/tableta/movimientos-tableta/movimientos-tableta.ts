import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { NgTemplateOutlet } from '@angular/common';
import { AfterViewInit, Component, ElementRef, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { SegmentedComponent } from '@ui/segmented/segmented';
import { MovementsFachada, enfocarBusquedaSiPiden } from '../../../movements.fachada';
import { MovimientosDetalleComponent } from '../../../componentes/movimientos-detalle/movimientos-detalle';
import { MovimientosFiltrosComponent } from '../../../componentes/movimientos-filtros/movimientos-filtros';
import { MovimientosListaComponent } from '../../../componentes/movimientos-lista/movimientos-lista';
import { MovimientosTabletaRielComponent } from '../movimientos-tableta-riel/movimientos-tableta-riel';
import { MovimientosResumenComponent } from '../../../componentes/movimientos-resumen/movimientos-resumen';

import { MovimientosFlujoDeCuentasComponent } from '../../../componentes/movimientos-flujo-de-cuentas/movimientos-flujo-de-cuentas';

@Component({
  selector: 'app-movimientos-tableta',
  imports: [
    MovimientosFlujoDeCuentasComponent,
    MovimientosCompromisosComponent,
    HlmButton,
    NgTemplateOutlet,
    HlmPopoverImports,
    IconComponent,
    SearchFieldComponent,
    SegmentedComponent,
    MovimientosDetalleComponent,
    MovimientosFiltrosComponent,
    MovimientosListaComponent,
    MovimientosResumenComponent,
    MovimientosTabletaRielComponent,
  ],
  templateUrl: './movimientos-tableta.html',
  host: {
    class: 'min-w-0',
    '[class]': "f.orientacion() === 'horizontal' ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'movimientos-tableta',
    '[attr.data-orientacion]': 'f.orientacion()',
  },
})
export class MovimientosTabletaComponent implements AfterViewInit {
  protected readonly f = inject(MovementsFachada);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    ponerAccionDeCabecera(() => this.f.accionDeCabecera());
  }

  ngAfterViewInit(): void {
    enfocarBusquedaSiPiden(this.host.nativeElement, this.f);
  }
}
