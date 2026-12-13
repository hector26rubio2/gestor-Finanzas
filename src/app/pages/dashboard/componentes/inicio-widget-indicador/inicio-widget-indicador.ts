import { Component, inject, input } from '@angular/core';
import type { Widget } from '@shared/tablero/dashboard.model';
import { ChartComponent, GraficaFantasmaComponent } from '@ui/chart';
import { DashboardFachada } from '../../dashboard.fachada';

@Component({
  selector: 'fin-inicio-widget-indicador',
  imports: [ChartComponent, GraficaFantasmaComponent],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col' },
  templateUrl: './inicio-widget-indicador.html',
})
export class InicioWidgetIndicadorComponent {
  protected readonly f = inject(DashboardFachada);
  readonly widget = input.required<Widget>();
}
