import { Component, inject, input } from '@angular/core';
import { DataTableComponent } from '@ui/data-table';
import { KpiComponent } from '@ui/kpi';
import { Widget } from '@shared/tablero/dashboard.model';
import { DashboardFachada } from '../../dashboard.fachada';
import { AccountListComponent } from '../../widgets/account-list/account-list';
import { CategoryListComponent } from '../../widgets/category-list/category-list';
import { ColorScaleComponent } from '../../widgets/color-scale/color-scale';
import { StatusBarsComponent } from '../../widgets/status-bars/status-bars';
import { InicioWidgetGraficaComponent } from '../inicio-widget-grafica/inicio-widget-grafica';
import { InicioWidgetIndicadorComponent } from '../inicio-widget-indicador/inicio-widget-indicador';

@Component({
  selector: 'fin-inicio-widget-cuerpo',
  imports: [
    AccountListComponent,
    CategoryListComponent,
    ColorScaleComponent,
    DataTableComponent,
    InicioWidgetGraficaComponent,
    InicioWidgetIndicadorComponent,
    KpiComponent,
    StatusBarsComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'widget-cuerpo' },
  templateUrl: './inicio-widget-cuerpo.html',
})
export class InicioWidgetCuerpoComponent {
  protected readonly f = inject(DashboardFachada);
  readonly widget = input.required<Widget>();
}
