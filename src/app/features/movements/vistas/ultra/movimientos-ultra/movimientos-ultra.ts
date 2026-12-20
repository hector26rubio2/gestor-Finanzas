import { Component, inject } from '@angular/core';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosEscritorioComponent } from '../../escritorio/movimientos-escritorio/movimientos-escritorio';
import { MovimientosResumenDelPeriodoComponent } from '../movimientos-resumen-del-periodo/movimientos-resumen-del-periodo';

@Component({
  selector: 'app-movimientos-ultra',
  imports: [PanelDerechoComponent, MovimientosEscritorioComponent, MovimientosResumenDelPeriodoComponent],
  template: `
    <app-movimientos-escritorio [filtrosPlegables]="true" [periodoEnResumen]="true" />
    <fin-panel-derecho
      class="gap-2! focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring [&_fin-panel-seccion]:p-3! [&_fin-panel-seccion>header]:mb-2! [&_[data-slot=resumen-del-periodo]>div]:py-1! [&_[data-slot=indicadores-del-periodo]]:gap-y-0! [&_[data-slot=indicadores-del-periodo]>div]:py-1! [&_[data-slot=categorias-principales]]:gap-2! [&_[data-slot=categorias-principales]+p]:mt-2!"
      tabindex="0"
      [etiqueta]="f.i18n.t('movements.panel.label')"
    >
      <app-movimientos-resumen-del-periodo data-tour="movimientos-kpis" [conIndicadores]="true" />
    </fin-panel-derecho>
  `,
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4',
    'data-slot': 'movimientos-ultra',
    '(click)': 'enfocarAccionDeLaFila($event)',
  },
})
export class MovimientosUltraComponent {
  protected readonly f = inject(MovementsFachada);

  protected enfocarAccionDeLaFila(evento: MouseEvent): void {
    const origen = evento.target;
    if (!(origen instanceof Element) || origen.closest('button, a, input, [role=checkbox]')) return;
    const fila = origen.closest('app-movimientos-escritorio fin-table tbody tr');
    fila?.querySelector<HTMLButtonElement>(':scope > td > button[aria-label]')?.focus({ preventScroll: true });
  }
}
