import { Component, inject } from '@angular/core';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosResumenDelPeriodoComponent } from '../movimientos-resumen-del-periodo/movimientos-resumen-del-periodo';
import { MovimientosTablaComponent } from '../../../componentes/tabla-de-movimientos/tabla-de-movimientos';

@Component({
  selector: 'app-movimientos-ultra',
  imports: [PanelDerechoComponent, MovimientosResumenDelPeriodoComponent, MovimientosTablaComponent],
  template: `
    <app-movimientos-tabla />
    <fin-panel-derecho [etiqueta]="f.i18n.t('movements.panel.label')">
      <app-movimientos-resumen-del-periodo [conIndicadores]="true" />
    </fin-panel-derecho>
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-start gap-4', 'data-slot': 'movimientos-ultra' },
})
export class MovimientosUltraComponent {
  protected readonly f = inject(MovementsFachada);
}
