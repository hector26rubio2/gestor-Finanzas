import { Component, inject, input } from '@angular/core';
import { P } from '@core/session';
import { Widget } from '@shared/tablero/dashboard.model';
import { DashboardFachada } from '../dashboard-fachada';
import { WidgetControlsComponent } from '../widgets/widget-controls/widget-controls';

@Component({
  selector: 'fin-inicio-widget-controles',
  imports: [WidgetControlsComponent],
  host: { style: 'display: contents' },
  template: `
    <fin-widget-controls
      [type]="widget().type"
      [dimension]="widget().dimension ?? 'category'"
      [measure]="widget().measure ?? 'expense'"
      [dimension2]="widget().dimension2 ?? 'kind'"
      [goalMin]="widget().goalMin ?? 0"
      [goalTarget]="widget().goalTarget ?? 0"
      [goalMax]="widget().goalMax ?? 0"
      [typeOptions]="f.widgetTypeOptions()"
      [dimensionOptions]="f.dimensionOptions()"
      [measureOptions]="f.measureOptions()"
      [showDimensionMeasure]="f.isGeneric(widget().type)"
      [showSeries]="f.needsDimension2(widget().type)"
      [showGoal]="f.needsGoal(widget().type)"
      [variant]="widget().variant ?? ''"
      [variantOptions]="f.variantOptions(widget().type)"
      [granularity]="widget().granularity ?? ''"
      [granularityOptions]="f.granularityOptions()"
      [showGranularity]="f.esDelMotor(widget().type)"
      [canReorder]="f.caps.allows(P.dashboard.widget.orden.editar)"
      [canChangeType]="f.caps.allows(P.dashboard.widget.tipo.editar)"
      [canHide]="f.caps.allows(P.dashboard.widget.deshabilitar)"
      (moveUp)="f.layout.moveWidget(widget().id, -1)"
      (moveDown)="f.layout.moveWidget(widget().id, 1)"
      (typeChange)="f.edicion.changeType(widget().id, $event)"
      (dimensionChange)="f.edicion.changeDimension(widget().id, $event)"
      (measureChange)="f.edicion.changeMeasure(widget().id, $event)"
      (dimension2Change)="f.edicion.changeDimension2(widget().id, $event)"
      (variantChange)="f.edicion.changeWidgetField(widget().id, 'variant', $event)"
      (granularityChange)="f.edicion.changeWidgetField(widget().id, 'granularity', $event || undefined)"
      (goalChange)="f.edicion.changeGoal(widget().id, $event.key, $event.value)"
      (hide)="f.edicion.hide(widget().id)"
    />
  `,
})
export class InicioWidgetControlesComponent {
  readonly f = inject(DashboardFachada);
  readonly P = P;
  readonly widget = input.required<Widget>();
}
