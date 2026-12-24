import { Component, inject } from '@angular/core';
import { PanelDerechoComponent } from '@ui/panel-derecho';
import { MovementsFachada } from '../../../movements.fachada';
import { MovimientosCompromisosComponent } from '../../../componentes/movimientos-compromisos/movimientos-compromisos';
import { MovimientosFlujoDeCuentasComponent } from '../../../componentes/movimientos-flujo-de-cuentas/movimientos-flujo-de-cuentas';
import { MovimientosEscritorioComponent } from '../../escritorio/movimientos-escritorio/movimientos-escritorio';
import { MovimientosResumenDelPeriodoComponent } from '../movimientos-resumen-del-periodo/movimientos-resumen-del-periodo';

@Component({
  selector: 'app-movimientos-ultra',
  imports: [
    PanelDerechoComponent,
    MovimientosCompromisosComponent,
    MovimientosFlujoDeCuentasComponent,
    MovimientosEscritorioComponent,
    MovimientosResumenDelPeriodoComponent,
  ],
  template: `
    <app-movimientos-escritorio [conContexto]="false" />
    <fin-panel-derecho
      class="focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      tabindex="0"
      [etiqueta]="f.i18n.t('movements.panel.label')"
    >
      <app-movimientos-flujo-de-cuentas />
      <app-movimientos-compromisos class="empty:hidden" />
      <app-movimientos-resumen-del-periodo data-tour="movimientos-kpis" />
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
