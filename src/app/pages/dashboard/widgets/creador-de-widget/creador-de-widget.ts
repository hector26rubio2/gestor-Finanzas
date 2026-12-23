import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { I18nService } from '@core/i18n';
import { ChartComponent, ChartOption } from '@ui/chart';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { OverlayComponent } from '@ui/overlay';
import { UiOption, UiSelectComponent } from '@ui/select';
import { ConfiguradorVisualComponent, GaleriaVisualComponent, TIPOS_DEL_MOTOR, definicionDe } from '@shared/graficas';
import type { ConfiguracionVisual } from '@shared/graficas';
import { Dimension, Measure, TWO_DIMENSION_TYPES, Widget, WidgetType } from '@shared/tablero/dashboard.model';
import { esGenerico } from '@pages/dashboard/widgets/edicion-de-widgets';
import { NumericInputDirective } from '@ui/numeric-input';

function sinSeries(opcion: ChartOption | null): boolean {
  const series = (opcion as { series?: unknown } | null)?.series;
  if (!Array.isArray(series)) return !series;
  return series.every((serie: { data?: unknown; links?: unknown[] }) =>
    Array.isArray(serie.data) ? serie.data.length === 0 && !serie.links?.length : !serie.data && !serie.links?.length,
  );
}

function sinTipo(config: ConfiguracionVisual): Omit<ConfiguracionVisual, 'tipo'> {
  const { tipo, ...resto } = config;
  void tipo;
  return resto;
}

@Component({
  selector: 'fin-creador-de-widget',
  imports: [
    NumericInputDirective,
    FormsModule,
    HlmButton,
    HlmInput,
    HlmSheetImports,
    NgTemplateOutlet,
    ChartComponent,
    FieldComponent,
    IconComponent,
    OverlayComponent,
    UiSelectComponent,
    ConfiguradorVisualComponent,
    GaleriaVisualComponent,
  ],
  templateUrl: './creador-de-widget.html',
})
export class CreadorDeWidgetComponent {
  readonly i18n = inject(I18nService);

  readonly ladoTableta = input<'right' | 'bottom' | null>(null);
  readonly puedeCrear = input(true);
  readonly tiposPermitidos = input<readonly string[] | null>(null);
  readonly otherTypeOptions = input<readonly UiOption[]>([]);
  readonly dimensionOptions = input<readonly UiOption[]>([]);
  readonly measureOptions = input<readonly UiOption[]>([]);
  readonly opcionDe = input.required<(widget: Widget) => ChartOption>();
  readonly hayDatos = input(true);
  readonly creado = output<Widget>();
  readonly cerrado = output<void>();

  newWidgetTitle = '';
  newWidgetWidth = 'wide';
  newWidgetDimension: Dimension = 'category';
  newWidgetDimension2: Dimension = 'kind';
  newWidgetMeasure: Measure = 'expense';
  newWidgetGoalMin = 0;
  newWidgetGoalTarget = 0;
  newWidgetGoalMax = 0;
  readonly nuevoVisual = signal<ConfiguracionVisual>({ tipo: 'bar', dimension: 'category', measure: 'expense' });
  readonly otroTipo = signal<WidgetType | ''>('');
  private readonly elegirPredeterminadaPermitida = effect(() => {
    const tipos = this.tiposPermitidos();
    if (tipos?.length && !tipos.includes(this.nuevoVisual().tipo)) this.elegirTipoDelMotor(tipos[0]);
  });

  readonly widthOptions = computed<readonly UiOption[]>(() => [
    { value: 'wide', label: this.i18n.t('dashboard.widgetWidth.wide') },
    { value: 'half', label: this.i18n.t('dashboard.widgetWidth.half') },
  ]);

  readonly vistaPrevia = computed(() =>
    this.otroTipo()
      ? null
      : this.opcionDe()({
          id: 'vista-previa',
          title: '',
          kicker: '',
          type: this.nuevoVisual().tipo,
          wide: true,
          ...sinTipo(this.nuevoVisual()),
        }),
  );

  readonly previaVacia = computed(() => !this.hayDatos() || sinSeries(this.vistaPrevia()));

  get newWidgetMetric(): WidgetType {
    return this.otroTipo() || this.nuevoVisual().tipo;
  }

  isGeneric(type: WidgetType): boolean {
    return esGenerico(type);
  }

  needsGoal(type: WidgetType): boolean {
    return type === 'indicator' || type === 'colorScale';
  }

  elegirTipoDelMotor(tipo: string): void {
    const definicion = definicionDe(tipo);
    if (!definicion || (this.tiposPermitidos() && !this.tiposPermitidos()!.includes(tipo))) return;
    this.otroTipo.set('');
    this.newWidgetWidth = definicion.ancha ? 'wide' : 'half';
    this.nuevoVisual.update((actual) => ({
      ...actual,
      tipo: definicion.tipo,
      variant: undefined,
      dimension: definicion.sugerida.dimension,
      dimension2: definicion.sugerida.dimension2,
      measure: definicion.sugerida.measure ?? 'expense',
    }));
  }

  crear(event: Event): void {
    event.preventDefault();
    if (!this.puedeCrear()) return;
    const title = this.newWidgetTitle.trim();
    if (!title) return;
    const tipo = this.newWidgetMetric;
    if (this.tiposPermitidos() && !this.tiposPermitidos()!.includes(tipo)) return;
    this.creado.emit({
      id: `custom-${Date.now()}`,
      title,
      kicker: this.i18n.t('dashboard.widget.custom.kicker'),
      type: tipo,
      wide: this.newWidgetWidth === 'wide' && tipo !== 'indicator',
      ...(TIPOS_DEL_MOTOR.has(tipo) ? sinTipo(this.nuevoVisual()) : esGenerico(tipo) ? this.configGenerica(tipo) : {}),
    });
    this.newWidgetTitle = '';
    this.otroTipo.set('');
  }

  private configGenerica(tipo: WidgetType): Partial<Widget> {
    return {
      dimension: this.newWidgetDimension,
      measure: this.newWidgetMeasure,
      ...(TWO_DIMENSION_TYPES.includes(tipo) ? { dimension2: this.newWidgetDimension2 } : {}),
      ...(this.needsGoal(tipo)
        ? { goalMin: this.newWidgetGoalMin, goalTarget: this.newWidgetGoalTarget, goalMax: this.newWidgetGoalMax }
        : {}),
    };
  }
}
