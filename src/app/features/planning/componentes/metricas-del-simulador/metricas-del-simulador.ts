import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import type { EscenarioGuardado } from '../../../../shared/proyecciones';
import { PlanningFachada, type Metrica } from '../../planning.fachada';

@Component({
  selector: 'fin-metricas-del-simulador',
  imports: [HlmTooltip, FieldComponent, FormsModule, HlmButton, HlmInput, UiSelectComponent, ZonaDeCargaComponent],
  templateUrl: './metricas-del-simulador.html',
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'metricas' },
})
export class MetricasDelSimuladorComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  readonly columnas = input(2);
  readonly filasCompactas = input(false);
  readonly conBarra = input(true);
  readonly metricasVerificadas = input<readonly Metrica[] | null>(null);
  readonly instantaneaDeDeuda = input<Omit<EscenarioGuardado, 'id' | 'nombre'> | null>(null);
  protected readonly plantillaDeColumnas = computed(
    () => `repeat(${this.filasCompactas() ? 1 : this.columnas()}, minmax(0, 1fr))`,
  );
}
