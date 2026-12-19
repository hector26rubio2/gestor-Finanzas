import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { AppStore } from '@core/state';
import { addMonthsToIso } from '@core/utils';
import { I18nService } from '@core/i18n';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';
import { UiSelectComponent } from '@ui/select';
import { FuentesDeLiquidez } from '../../dominio/fuentes-de-liquidez';
import { PlanningFachada } from '../../planning.fachada';
import { DeudasDelPlanComponent } from '../deudas-del-plan/deudas-del-plan';
import { EventosDelPlanComponent } from '../eventos-del-plan/eventos-del-plan';
import { FlujoDelPlanComponent } from '../flujo-del-plan/flujo-del-plan';
import { SeccionDelPlanComponent } from '../seccion-del-plan/seccion-del-plan';

@Component({
  selector: 'fin-parametros-del-simulador',
  imports: [
    DateFieldComponent,
    FieldComponent,
    FormsModule,
    HlmButton,
    HlmInput,
    MontoInputDirective,
    NumericInputDirective,
    UiSelectComponent,
    DeudasDelPlanComponent,
    EventosDelPlanComponent,
    FlujoDelPlanComponent,
    SeccionDelPlanComponent,
  ],
  templateUrl: './parametros-del-simulador.html',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'parametros' },
})
export class ParametrosDelSimuladorComponent {
  readonly ultra = input(false);
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  private readonly preferencias = inject(AppStore).preferences;
  private readonly liquidez = inject(FuentesDeLiquidez, { optional: true });
  protected readonly opcionesDeInicio = computed(() => {
    const fecha = this.f.hoy().slice(0, 7) + '-01';
    const formato = new Intl.DateTimeFormat(this.preferencias().locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return Array.from({ length: this.liquidez?.cantidad ?? 13 }, (_, i) => {
      const value = addMonthsToIso(fecha, i).slice(0, 7);
      return { value, label: formato.format(new Date(value + '-01T00:00:00Z')) };
    });
  });
  protected readonly objetivo = computed(() =>
    (['monto', 'fecha'] as const).map((value) => ({
      value,
      label: this.i18n.t('planning.debtMode.' + value),
    })),
  );
  protected readonly abonoObjetivo = computed(() =>
    this.liquidez ? this.liquidez.abonoObjetivoDelPlan() : this.f.abonoObjetivo(),
  );
  protected readonly finEstimado = computed(() => {
    if (!this.liquidez) return this.f.etiquetaDeMes(this.f.escenario().mesSinDeudas);
    const mes = this.liquidez.pagosDelObjetivo().mesSinDeudaPropuesta;
    if (!mes) return this.i18n.t('planning.sim.never');
    return new Intl.DateTimeFormat(this.preferencias().locale, {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(mes + '-01T00:00:00Z'));
  });
  protected readonly faltaCaja = computed(() => {
    if (!this.liquidez || this.liquidez.cargando() || this.liquidez.fuentesIncompletas()) return 0;
    const plazo = this.f.modoDeDeudas() === 'fecha' ? (this.f.plazoDelObjetivo() ?? 0) : undefined;
    return Math.max(
      0,
      ...this.liquidez
        .mesesProyectados()
        .slice(0, plazo)
        .map((m) => -m.saldoPropuesto),
    );
  });
  protected elegirModo(valor: string): void {
    if (valor === 'monto' || valor === 'fecha') this.f.modoDeDeudas.set(valor);
  }
}
