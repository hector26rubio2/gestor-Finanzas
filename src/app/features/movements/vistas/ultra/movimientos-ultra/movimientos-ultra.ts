import { Component, inject } from '@angular/core';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosEscritorioComponent } from '../../escritorio/movimientos-escritorio/movimientos-escritorio';
import { MovimientosResumenDelPeriodoComponent } from '../movimientos-resumen-del-periodo/movimientos-resumen-del-periodo';

@Component({
  selector: 'app-movimientos-ultra',
  imports: [PanelDerechoComponent, MovimientosEscritorioComponent, MovimientosResumenDelPeriodoComponent],
  template: `
    <app-movimientos-escritorio class="max-w-[110rem]" />
    <fin-panel-derecho [etiqueta]="f.i18n.t('movements.panel.label')">
      <app-movimientos-resumen-del-periodo [conIndicadores]="true" />
    </fin-panel-derecho>
  `,
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'movimientos-ultra' },
})
export class MovimientosUltraComponent {
  protected readonly f = inject(MovementsFachada);
}
