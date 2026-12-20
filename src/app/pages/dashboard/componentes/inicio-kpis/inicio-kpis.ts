import { Component, inject, input } from '@angular/core';
import { P } from '@core/modelo';
import { DashboardFachada } from '../../dashboard.fachada';
import { KpiStripComponent } from '../../kpis/kpi-strip/kpi-strip';

@Component({
  selector: 'fin-inicio-kpis',
  imports: [KpiStripComponent],
  host: { class: 'block min-w-0', 'data-slot': 'inicio-kpis' },
  template: `
    @if (f.mostrarKpis()) {
      <fin-kpi-strip
        data-tour="dashboard-kpis"
        [fixedKpis]="f.fixedKpiItems()"
        [customKpis]="f.kpisPropios()"
        [flow]="f.kpiFlowVisible()"
        [compactarUltrawide]="f.pantalla.dispositivo() === 'ultra'"
        [conCarrusel]="conCarrusel()"
        [defaults]="f.layout.kpiDefaults()"
        [resizable]="f.customizing()"
        (resize)="f.layout.resizeKpi($event.id, $event.change)"
        (move)="f.moverKpi($event.id, $event.direction)"
        (drop)="f.soltarKpi($event.from, $event.to)"
        [canRemove]="f.customizing() && f.permite(P.dashboard.widget.deshabilitar)"
        [canCreate]="f.customizing() && f.permite(P.dashboard.widget.crear)"
        (hideKpi)="f.ocultarKpi($event)"
        (deleteKpi)="f.pedirEliminarKpi($event)"
        (openCreator)="f.openKpiCreator()"
        (rangesChange)="f.layout.saveRanges($event.id, $event.ranges)"
      />
    }
  `,
})
export class InicioKpisComponent {
  readonly conCarrusel = input(false);
  readonly f = inject(DashboardFachada);
  readonly P = P;
}
