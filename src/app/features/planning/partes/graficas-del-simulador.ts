import { Component, computed, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ChartCardComponent } from '@ui/chart';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PlanningFachada } from '../planning-fachada';

@Component({
  selector: 'fin-graficas-del-simulador',
  imports: [ChartCardComponent, ZonaDeCargaComponent],
  templateUrl: './graficas-del-simulador.html',
  host: { class: 'block min-w-0', 'data-slot': 'graficas' },
})
export class GraficasDelSimuladorComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly sim = this.f.sim;
  protected readonly i18n = inject(I18nService);
  readonly columnas = input(1);
  protected readonly plantillaDeColumnas = computed(() => `repeat(${this.columnas()}, minmax(0, 1fr))`);
}
