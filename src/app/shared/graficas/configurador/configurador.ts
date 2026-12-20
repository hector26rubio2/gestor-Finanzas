import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmInput } from '@spartan-ng/helm/input';
import { I18nService } from '@core/i18n';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import {
  limiteDePareto,
  medidaDePareto,
  MEDIDAS_DE_PARETO,
  MAX_PARETO,
  MIN_PARETO,
} from '@shared/graficas/constructores/pareto';
import { MAXIMO_DE_GRUPOS_PARA_CORRELACION } from '../constructores/correlacion-de-gastos';
import { LIMITE_MAXIMO_DE_INTERVALOS } from '../constructores/distribucion-historica';
import { MUESTRA_MINIMA_DE_TENDENCIA } from '@shared/graficas/constructores/tendencia-lineal';
import { definicionDe } from '@shared/graficas/catalogo';
import type { ConfiguracionVisual } from '@shared/graficas/modelo';
import { OpcionesDeGraficas } from '@shared/graficas/opciones-de-graficas';
import { NumericInputDirective } from '@ui/numeric-input';

@Component({
  selector: 'fin-configurador-visual',
  imports: [NumericInputDirective, FormsModule, HlmInput, FieldComponent, UiSelectComponent],
  host: { class: 'grid grid-cols-2 gap-3 max-[520px]:grid-cols-1' },
  template: `
    @if (conTipo()) {
      <fin-field [label]="i18n.t('charts.picker.label')" [full]="true">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="config().tipo"
          (ngModelChange)="cambiar({ tipo: $event, variant: undefined })"
          [options]="opciones.tipos()"
          [ariaLabel]="i18n.t('charts.picker.label')"
        />
      </fin-field>
    }
    @if (definicion()?.dimensiones) {
      <fin-field [label]="i18n.t('dashboard.widgetForm.dimensionAxis')">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="esTendencia() ? 'date' : (config().dimension ?? 'category')"
          [disabled]="esTendencia()"
          (ngModelChange)="cambiar({ dimension: $event })"
          [options]="opciones.dimensiones()"
          [ariaLabel]="i18n.t('dashboard.widgetActions.dimension.ariaLabel')"
        />
      </fin-field>
    }
    @if (definicion()?.dimensiones === 2) {
      <fin-field [label]="i18n.t('dashboard.widgetActions.series.ariaLabel')">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="config().dimension2 ?? 'kind'"
          (ngModelChange)="cambiar({ dimension2: $event })"
          [options]="opcionesDeSerie()"
          [ariaLabel]="i18n.t('dashboard.widgetForm.dimension2.ariaLabel')"
        />
      </fin-field>
    }
    @if (definicion()?.usaMedida) {
      <fin-field [label]="i18n.t('dashboard.widgetForm.measureValue')">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="medidaActual()"
          (ngModelChange)="cambiar({ measure: $event })"
          [options]="medidasDisponibles()"
          [ariaLabel]="i18n.t('dashboard.widgetActions.measure.ariaLabel')"
        />
      </fin-field>
    }
    @if (variantes().length) {
      <fin-field [label]="i18n.t('charts.variant.label')">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="config().variant ?? variantes()[0].value"
          (ngModelChange)="cambiar({ variant: $event })"
          [options]="variantes()"
          [ariaLabel]="i18n.t('charts.variant.label')"
        />
      </fin-field>
    }
    @if (!avanzado() || agrupaFechas()) {
      <fin-field [label]="i18n.t('charts.granularity.label')">
        <fin-select
          [ngModelOptions]="{ standalone: true }"
          [ngModel]="config().granularity ?? ''"
          (ngModelChange)="cambiar({ granularity: $event || undefined })"
          [options]="opcionesGranularidad()"
          [ariaLabel]="i18n.t('charts.granularity.label')"
        />
      </fin-field>
    }
    @if (config().tipo !== 'historicalBand') {
      <fin-field [label]="etiquetaDeLimite()">
        <input
          hlmInput
          type="number"
          [min]="minimoDeLimite()"
          [max]="maximoDeLimite()"
          step="1"
          [attr.aria-label]="etiquetaDeLimite()"
          #limite
          [value]="valorDelLimite()"
          (change)="cambiarLimite(limite)"
        />
      </fin-field>
    }
    @if (esTendencia()) {
      <p class="col-span-full text-xs text-muted-foreground">
        {{ i18n.t('charts.trend.help', { count: muestraMinimaDeTendencia }) }}
      </p>
    }
    @if (esPareto()) {
      <p class="col-span-full text-xs text-muted-foreground">{{ i18n.t('charts.pareto.help') }}</p>
    }
  `,
})
export class ConfiguradorVisualComponent {
  readonly i18n = inject(I18nService);
  readonly opciones = inject(OpcionesDeGraficas);
  readonly config = model.required<ConfiguracionVisual>();
  readonly conTipo = input(true);
  readonly avanzado = input(false);
  readonly definicion = computed(() => definicionDe(this.config().tipo));
  readonly variantes = computed(() =>
    this.opciones.variantes(this.config().tipo).filter((v) => this.avanzado() || v.value !== 'trend'),
  );
  readonly esTendencia = computed(() => this.config().tipo === 'line' && this.config().variant === 'trend');
  readonly muestraMinimaDeTendencia = MUESTRA_MINIMA_DE_TENDENCIA;
  readonly Number = Number;
  readonly esPareto = computed(() => this.config().tipo === 'pareto');
  readonly medidaActual = computed(() =>
    this.esPareto() ? medidaDePareto(this.config().measure) : (this.config().measure ?? 'expense'),
  );
  readonly medidasDisponibles = computed(() =>
    this.esPareto()
      ? this.opciones
          .medidas()
          .filter((opcion) => MEDIDAS_DE_PARETO.some((medida) => medida === opcion.value))
          .map((opcion) =>
            opcion.value === 'amount' ? { ...opcion, label: this.i18n.t('charts.pareto.gross') } : opcion,
          )
      : this.esCorrelacion()
        ? this.opciones.medidas().filter((m) => m.value === 'expense' || m.value === 'count')
        : this.opciones.medidas(),
  );
  readonly esCorrelacion = computed(() => this.config().tipo === 'spendingCorrelation');
  readonly minimoDeLimite = computed(() => (this.esPareto() ? MIN_PARETO : this.esCorrelacion() ? 2 : 3));
  readonly opcionesGranularidad = computed(() =>
    this.esCorrelacion()
      ? this.opciones.granularidades().filter((o) => o.value === '' || o.value === 'day' || o.value === 'month')
      : this.opciones.granularidades(),
  );
  readonly maximoDeLimite = computed(() =>
    this.esPareto()
      ? MAX_PARETO
      : this.esCorrelacion()
        ? MAXIMO_DE_GRUPOS_PARA_CORRELACION
        : this.config().tipo === 'historicalDistribution'
          ? LIMITE_MAXIMO_DE_INTERVALOS
          : 60,
  );
  readonly valorDelLimite = computed(() =>
    this.esPareto() ? limiteDePareto(this.config().limit) : (this.config().limit ?? ''),
  );
  readonly etiquetaDeLimite = computed(() =>
    this.i18n.t(
      this.config().tipo === 'pareto'
        ? 'charts.pareto.limit'
        : this.config().tipo === 'multiLine'
          ? 'charts.limit.series'
          : this.esCorrelacion()
            ? 'charts.spendingCorrelation.limit'
            : this.config().tipo === 'historicalDistribution'
              ? 'charts.historicalDistribution.intervalLimit'
              : 'charts.limit.label',
    ),
  );
  readonly opcionesDeSerie = computed(() =>
    this.opciones
      .dimensiones()
      .filter((opcion) => !this.avanzado() || opcion.value !== (this.config().dimension ?? 'category')),
  );
  readonly agrupaFechas = computed(() => {
    const { tipo, dimension, dimension2 } = this.config();
    const definicion = this.definicion();
    return (
      tipo === 'spendingCorrelation' ||
      tipo === 'historicalBand' ||
      (tipo !== 'themeRiver' &&
        !!definicion?.dimensiones &&
        (dimension === 'date' || (definicion.dimensiones === 2 && dimension2 === 'date')))
    );
  });

  cambiarLimite(campo: HTMLInputElement): void {
    this.cambiar({ limit: campo.value === '' ? undefined : campo.valueAsNumber });
    campo.value = String(this.valorDelLimite());
  }

  cambiar(cambios: Partial<ConfiguracionVisual>): void {
    this.config.update((actual) => {
      const siguiente = { ...actual, ...cambios };
      if (
        this.avanzado() &&
        definicionDe(siguiente.tipo)?.dimensiones === 2 &&
        siguiente.dimension === siguiente.dimension2
      )
        siguiente.dimension2 = siguiente.dimension === 'category' ? 'account' : 'category';
      if (siguiente.tipo === 'line' && siguiente.variant === 'trend') siguiente.dimension = 'date';
      if (siguiente.tipo === 'spendingCorrelation' && siguiente.measure !== 'count') siguiente.measure = 'expense';
      if (siguiente.tipo === 'pareto') siguiente.measure = medidaDePareto(siguiente.measure);
      if (siguiente.limit !== undefined)
        siguiente.limit = Number.isFinite(siguiente.limit)
          ? siguiente.tipo === 'pareto'
            ? limiteDePareto(siguiente.limit)
            : Math.min(
                siguiente.tipo === 'spendingCorrelation'
                  ? MAXIMO_DE_GRUPOS_PARA_CORRELACION
                  : siguiente.tipo === 'historicalDistribution'
                    ? LIMITE_MAXIMO_DE_INTERVALOS
                    : 60,
                Math.max(siguiente.tipo === 'spendingCorrelation' ? 2 : 3, Math.round(siguiente.limit)),
              )
          : undefined;
      return siguiente;
    });
  }
}
