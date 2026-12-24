import { ESTADISTICA_BASE } from './dominio/estadistica-layout';
import type { TableColumn } from '@ui/data-table';
import { tipoDeMovimiento } from '@shared/movements';
import { compactMoney } from '@shared/utils';
import { aEscalaDelTablero, deEscalaDelTablero, type SeleccionDePeriodo } from '@ui/selector-periodo/periodo';
import { DisenoDeIndicadores } from './dominio/diseno-de-indicadores';
import { ResumenDeInicio } from './dominio/resumen-de-inicio';
import { DashboardPeriodo } from './periodo/dashboard-periodo';
import { Injectable, Injector, computed, effect, inject, runInInjectionContext, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { periodoDeLaEscala } from '@features/movements/dominio/filtros-por-url';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { I18nService } from '@core/i18n';
import { UiOption } from '@ui/select';
import { DashboardVisuals } from './dominio/dashboard-visuals';
import type { KpiDefinition } from '@shared/tablero/dashboard-layout.service';
import type { KpiFormula } from '@shared/tablero/dashboard.model';
import { CUSTOM_KPI_PREFIX, FIXED_KPI_PREFIX } from './kpis/kpi-strip/kpi-strip';
import { DashboardLayoutService } from '@shared/tablero/dashboard-layout.service';
import { FlowDefault, WIDGET_MIN_COLS } from '@shared/tablero/dashboard-layout';
import { visualesDelResumen } from './dominio/resumen-visuales';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import { Pantalla } from '@ui/pantalla';

import { WidgetType, Dimension, Widget, TWO_DIMENSION_TYPES } from '@shared/tablero/dashboard.model';
import { DashboardKpis } from './dominio/dashboard-kpis';
import { DatosDelTablero } from './dominio/dashboard-datos';
import { AgendaDelResumen } from './dominio/agenda-del-resumen';
import { CuentasDelResumen } from './dominio/cuentas-del-resumen';
import { DeudoresDelResumen } from './dominio/deudores-del-resumen';
import { TarjetasDelResumen } from './dominio/tarjetas-del-resumen';
import { estadoDe } from '@shared/tablero/kpi-ranges';
import { construirKpisFijos } from './dominio/kpis-fijos';
import { EdicionDeWidgets, esGenerico } from './widgets/edicion-de-widgets';
import { OpcionesDeGraficas, TIPOS_DEL_MOTOR } from '@shared/graficas';

const KPI_HEIGHT = 110;

export type { FilaReciente } from './dominio/resumen-de-inicio';

const VISTAS_DEL_TABLERO = ['resumen', 'tablero', 'estadistica'] as const;
type VistaDelTablero = (typeof VISTAS_DEL_TABLERO)[number];

@Injectable()
export class DashboardFachada {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  readonly i18n = inject(I18nService);

  private readonly graficas: DashboardVisuals = new DashboardVisuals({
    scale: () => this.scale(),
    range: () => this.range(),
    movements: () => this.movements(),
    timeline: () => this.timeline(),
    categoryDistribution: () => this.categoryDistribution(),
    expense: () => this.expense(),
    resumen: () => this.resumen(),
    measureOptions: () => this.measureOptions(),
  });
  readonly flujoOption = this.graficas.flujoOption;
  readonly tendenciaOption = this.graficas.tendenciaOption;
  readonly dispersionOption = this.graficas.dispersionOption;
  readonly anilloOption = this.graficas.anilloOption;
  readonly apiladoOption = this.graficas.apiladoOption;
  readonly tasaDeAhorro = this.graficas.tasaDeAhorro;
  readonly medidorOption = this.graficas.medidorOption;
  readonly intensidadOption = this.graficas.intensidadOption;
  readonly cubetasDelHistograma = this.graficas.cubetasDelHistograma;
  readonly histogramaOption = this.graficas.histogramaOption;

  private readonly indicadores = new DashboardKpis(
    {
      range: () => this.range(),
      historial: () => this.historial(),
      historiaEtiqueta: () => this.historiaEtiqueta(),
      movements: () => this.movements(),
      categoryDistribution: () => this.categoryDistribution(),
      income: () => this.income(),
      expense: () => this.expense(),
      resumen: () => this.resumen(),
      measureOptions: () => this.measureOptions(),
    },
    this.graficas,
  );
  readonly customKpis = this.indicadores.customKpis;
  readonly kpiCreatorOpen = this.indicadores.kpiCreatorOpen;
  readonly newKpiDimension = this.indicadores.newKpiDimension;
  readonly filterDimensionOptions = this.indicadores.filterDimensionOptions;
  readonly filterValueOptions = this.indicadores.filterValueOptions;
  readonly usedKpiKeys = this.indicadores.usedKpiKeys;
  readonly filterableFormulaOptions = this.indicadores.filterableFormulaOptions;
  readonly creatorFormulaOptions = this.indicadores.creatorFormulaOptions;
  readonly kpiFormulaOptions = this.indicadores.kpiFormulaOptions;
  readonly usedKpiFormulas = this.indicadores.usedKpiFormulas;
  readonly availableKpiFormulaOptions = this.indicadores.availableKpiFormulaOptions;
  readonly customKpiItems = this.indicadores.customKpiItems;

  get newKpiLabel(): string {
    return this.indicadores.newKpiLabel;
  }
  set newKpiLabel(valor: string) {
    this.indicadores.newKpiLabel = valor;
  }
  get newKpiFormula(): KpiFormula {
    return this.indicadores.newKpiFormula;
  }
  set newKpiFormula(valor: KpiFormula) {
    this.indicadores.newKpiFormula = valor;
  }
  get newKpiFilterValue(): string {
    return this.indicadores.newKpiFilterValue;
  }
  set newKpiFilterValue(valor: string) {
    this.indicadores.newKpiFilterValue = valor;
  }

  formatMeasure(value: number, widget: Pick<Widget, 'measure'>): string {
    return this.graficas.formatMeasure(value, widget);
  }
  widgetOption(widget: Widget) {
    return this.graficas.widgetOption(widget);
  }
  indicatorStatus(widget: Widget) {
    return this.graficas.indicatorStatus(widget);
  }
  colorScalePercent(widget: Widget): number {
    return this.graficas.colorScalePercent(widget);
  }
  colorScaleMetaPercent(widget: Widget): number {
    return this.graficas.colorScaleMetaPercent(widget);
  }
  statusBarsRows(widget: Widget) {
    return this.graficas.statusBarsRows(widget);
  }
  cardValue(widget: Widget): number {
    return this.graficas.cardValue(widget);
  }
  measureLabel(widget: Widget): string {
    return this.graficas.measureLabel(widget);
  }
  rangosDe(id: string, formula: KpiFormula) {
    return this.indicadores.rangosDe(id, formula);
  }
  variacion(serie: readonly number[]): number | null {
    return this.indicadores.variacion(serie);
  }
  kpiValue(formula: KpiFormula): number | null {
    return this.indicadores.kpiValue(formula);
  }
  kpiSeriesFor(formula: KpiFormula): number[] {
    return this.indicadores.kpiSeriesFor(formula);
  }
  kpiValueDe(kpi: KpiDefinition): number | null {
    return this.indicadores.kpiValueDe(kpi);
  }
  kpiSeriesDe(kpi: KpiDefinition): number[] {
    return this.indicadores.kpiSeriesDe(kpi);
  }
  kpiStatusFor(id: string, formula: KpiFormula, valor?: number | null) {
    return this.indicadores.kpiStatusFor(id, formula, valor);
  }
  kpiProgressFor(formula: KpiFormula): number | null {
    return this.indicadores.kpiProgressFor(formula);
  }
  kpiTrend(formula: KpiFormula): number | null {
    return this.indicadores.kpiTrend(formula);
  }
  tendenciaAbs(valor: number): string {
    return this.indicadores.tendenciaAbs(valor);
  }
  kpiFormatValue(formula: KpiFormula, valor: number | null): string {
    return this.indicadores.kpiFormatValue(formula, valor);
  }
  kpiHintFor(formula: KpiFormula): string {
    return this.indicadores.kpiHintFor(formula);
  }
  kpiLabelFor(formula: KpiFormula): string {
    return this.indicadores.kpiLabelFor(formula);
  }
  kpiIcon(formula: KpiFormula) {
    return this.indicadores.kpiIcon(formula);
  }
  kpiTone(formula: KpiFormula) {
    return this.indicadores.kpiTone(formula);
  }
  kpiSubirEsBueno(formula: KpiFormula): boolean {
    return this.indicadores.kpiSubirEsBueno(formula);
  }
  openKpiCreator(): void {
    this.indicadores.openKpiCreator();
  }
  createKpi(event: Event): void {
    this.indicadores.createKpi(event);
  }
  removeKpi(id: string): void {
    this.indicadores.removeKpi(id);
  }

  readonly pantalla = inject(Pantalla);
  readonly filasDeWidgetTabla = computed(() => (this.pantalla.tamano() === 'compacto' ? 2 : 8));
  readonly filasDeMovimientosRecientes = computed(() =>
    this.pantalla.tamano() === 'compacto' ? 3 : this.pantalla.tamano() === 'medio' ? 8 : 15,
  );
  readonly periodo = inject(DashboardPeriodo);
  readonly scale = this.periodo.scale;
  readonly anchor = this.periodo.anchor;
  readonly range = this.periodo.range;
  readonly historiaEtiqueta = this.periodo.historiaEtiqueta;
  readonly verTodosParams = computed(() => {
    const periodo = periodoDeLaEscala(this.scale(), this.range());
    const cuenta = this.datos.accountId();
    const categoria = this.datos.globalCategory();
    return { periodo, ...(cuenta === 'all' ? {} : { cuenta }), ...(categoria === 'all' ? {} : { categoria }) };
  });

  readonly P = P;
  private readonly inyector = inject(Injector);
  readonly customizing = signal(false);
  private readonly llegoConTablero = inject(ActivatedRoute).snapshot.queryParamMap.has('tablero');
  private readonly vistaElegida = signal<VistaDelTablero | ''>('');
  private readonly urlDeLaVista = sincronizarConLaUrl('vista', this.vistaElegida, '', (valor) =>
    VISTAS_DEL_TABLERO.includes(valor as VistaDelTablero),
  );
  private readonly hayVisualesDeResumen = computed(() =>
    Object.values(visualesDelResumen((permiso) => this.caps.allows(permiso))).some(Boolean),
  );
  readonly puedeVerEstadistica = computed(() =>
    [P.movimientos.ver, P.dashboard.kpi.gastos, P.dashboard.widget.tendencia].every((permiso) =>
      this.caps.allows(permiso),
    ),
  );
  readonly vista = computed<VistaDelTablero>(() => {
    const elegida = this.vistaElegida();
    return elegida && (elegida !== 'estadistica' || this.puedeVerEstadistica())
      ? elegida
      : this.llegoConTablero || !this.hayVisualesDeResumen()
        ? 'tablero'
        : 'resumen';
  });
  readonly enResumen = computed(() => this.vista() === 'resumen');
  readonly enEstadistica = computed(() => this.vista() === 'estadistica');
  readonly cifrasOcultas = signal(false);
  readonly puedeVerSaldo = computed(
    () => this.enResumen() && !this.nadaQueMostrar() && this.caps.allows(P.dashboard.kpi.balance),
  );
  readonly opcionesDeVista = computed<readonly { value: VistaDelTablero; label: string }[]>(() => [
    { value: 'resumen', label: this.i18n.t('dashboard.view.summary') },
    { value: 'tablero', label: this.i18n.t('dashboard.view.explore') },
    ...(this.puedeVerEstadistica()
      ? [{ value: 'estadistica' as const, label: this.i18n.t('dashboard.stats.tab') }]
      : []),
  ]);
  cambiarVista(valor: string): void {
    if (
      VISTAS_DEL_TABLERO.includes(valor as VistaDelTablero) &&
      (valor !== 'estadistica' || this.puedeVerEstadistica())
    )
      this.vistaElegida.set(valor as VistaDelTablero);
  }
  readonly layout = inject(DashboardLayoutService);
  readonly widgetMinCols = WIDGET_MIN_COLS;

  readonly kpisPropios = computed(() => (this.caps.allows(P.dashboard.widget.propios) ? this.customKpiItems() : []));

  private readonly widgetsById = computed(() => new Map(this.widgets().map((widget) => [widget.id, widget])));

  private readonly sincronizarDiseno = effect(() => {
    this.layout.widgetDefaults.set([
      ...this.widgets().map((widget) => this.disenoPorDefecto(widget)),
      ...ESTADISTICA_BASE,
    ]);
    this.layout.kpiDefaults.set([
      ...this.fixedKpiItems().map((kpi) => ({ id: FIXED_KPI_PREFIX + kpi.key, cols: 3, height: KPI_HEIGHT })),
      ...this.kpisPropios().map((kpi) => ({ id: CUSTOM_KPI_PREFIX + kpi.id, cols: 3, height: KPI_HEIGHT })),
    ]);
  });

  widgetById(id: string): Widget | undefined {
    return this.widgetsById().get(id);
  }

  private disenoPorDefecto(widget: Widget): FlowDefault {
    const full = (widget.wide || widget.type === 'table') && widget.type !== 'indicator';
    const heights: Partial<Record<WidgetType, number>> = {
      table: 520,
      card: 190,
      gauge: 340,
      heatmap: 300,
      indicator: 410,
    };
    return { id: widget.id, cols: full ? 12 : 6, height: heights[widget.type] ?? 360 };
  }

  readonly soloLectura = computed(() => !!this.store.user() && !this.caps.allows(P.movimientos.crear));
  readonly puedePersonalizar = computed(
    () =>
      !this.layout.soloLectura() &&
      (this.caps.allows(P.dashboard.widget.orden.editar) ||
        this.caps.allows(P.dashboard.widget.tipo.editar) ||
        this.caps.allows(P.dashboard.widget.deshabilitar) ||
        this.caps.allows(P.dashboard.widget.crear)),
  );

  readonly algunKpi = computed(
    () =>
      this.caps.allows(P.dashboard.kpi.balance) ||
      this.caps.allows(P.dashboard.kpi.ingresos) ||
      this.caps.allows(P.dashboard.kpi.gastos) ||
      this.caps.allows(P.dashboard.kpi.recuento) ||
      (this.customKpis().length > 0 && this.caps.allows(P.dashboard.widget.propios)),
  );
  readonly mostrarKpis = computed(() => this.customizing() || (this.algunKpi() && this.kpiFlowVisible().length > 0));
  readonly fixedKpiItems = computed(() =>
    construirKpisFijos({
      allows: (permiso) => this.caps.allows(permiso),
      t: (key) => this.i18n.t(key),
      money: (value) => this.store.money(value),
      number: (value) => this.store.number(value),
      periodLabel: this.periodo.periodLabel(),
      net: this.net(),
      income: this.income(),
      expense: this.expense(),
      count: this.movements().length,
      tendencia: (key, formula, valor) => {
        const serie = this.kpiSeriesFor(formula);
        const rangos = this.rangosDe(FIXED_KPI_PREFIX + key, formula);
        return {
          series: serie,
          delta: this.variacion(serie),
          status: estadoDe(valor, rangos),
          ranges: rangos,
          caption: serie.length > 1 ? this.historiaEtiqueta() : '',
        };
      },
    }),
  );
  private readonly diseno: DisenoDeIndicadores = new DisenoDeIndicadores({
    indicadoresFijos: () => this.fixedKpiItems(),
    indicadoresPropios: () => this.kpisPropios(),
    hayWidgetsOcultos: () => this.hidden().length > 0,
    eliminarIndicador: (id) => this.removeKpi(id),
  });
  readonly kpiFlowVisible = this.diseno.kpiFlowVisible;
  readonly kpisOcultos = this.diseno.kpisOcultos;
  readonly hayOcultos = this.diseno.hayOcultos;
  readonly kpiPorEliminar = this.diseno.kpiPorEliminar;
  readonly ocultarKpi = this.diseno.ocultarKpi;
  readonly mostrarKpi = this.diseno.mostrarKpi;
  readonly moverKpi = this.diseno.moverKpi;
  readonly soltarKpi = this.diseno.soltarKpi;
  readonly pedirEliminarKpi = this.diseno.pedirEliminarKpi;
  readonly confirmarEliminarKpi = this.diseno.confirmarEliminarKpi;

  readonly nadaQueMostrar = computed(
    () =>
      !this.algunKpi() && !this.algunWidget() && !this.caps.allows(P.dashboard.tabla.ver) && !this.puedePersonalizar(),
  );

  private readonly hayVariacion = computed(() =>
    [P.dashboard.kpi.balance, P.dashboard.kpi.ingresos, P.dashboard.kpi.gastos].some((codigo) =>
      this.caps.allows(codigo),
    ),
  );
  readonly hayComparativos = computed(() => this.hayVariacion() || this.caps.allows(P.dashboard.tabla.ver));

  readonly algunWidget = computed(() =>
    [
      P.dashboard.widget.flujo,
      P.dashboard.widget.categorias,
      P.dashboard.widget.cuentas,
      P.dashboard.widget.tendencia,
      P.dashboard.widget.compromisos,
      P.dashboard.widget.salud,
      P.dashboard.widget.propios,
    ].some((codigo) => this.caps.allows(codigo)),
  );

  private agendaDelResumen?: AgendaDelResumen;
  private deudoresDelResumen?: DeudoresDelResumen;
  get agenda(): AgendaDelResumen {
    return (this.agendaDelResumen ??= runInInjectionContext(this.inyector, () => new AgendaDelResumen()));
  }
  get deudores(): DeudoresDelResumen {
    return (this.deudoresDelResumen ??= runInInjectionContext(this.inyector, () => new DeudoresDelResumen()));
  }
  readonly tarjetasPorPagar = new TarjetasDelResumen();
  readonly cuentasYTarjetas = new CuentasDelResumen();

  readonly datos: DatosDelTablero = new DatosDelTablero({
    dimensionKey: (movement, dimension) => this.graficas.dimensionKey(movement, dimension),
    typeLabel: (type) => this.typeLabel(type),
    nadaQueMostrar: () => this.nadaQueMostrar(),
    comparandoElAnio: () => this.vista() === 'tablero' && this.hayVariacion(),
  });
  readonly accountId = this.datos.accountId;
  readonly accountType = this.datos.accountType;
  readonly globalCategory = this.datos.globalCategory;
  readonly localCategory = this.datos.localCategory;
  readonly seleccion = this.datos.seleccion;
  readonly historial = this.datos.historial;
  readonly movements = this.datos.movements;
  readonly income = this.datos.income;
  readonly expense = this.datos.expense;
  readonly net = this.datos.net;
  readonly resumen = this.datos.resumen;
  readonly timeline = this.datos.timeline;
  readonly categoryDistribution = this.datos.categoryDistribution;
  readonly accountDistribution = this.datos.accountDistribution;
  readonly hasFilters = this.datos.hasFilters;
  readonly edicion = new EdicionDeWidgets();
  readonly widgets = this.edicion.visibles;
  readonly widgetsDeEstadistica = computed(() => {
    if (!this.puedeVerEstadistica()) return [];
    const visibles = this.widgets().filter((w) => w.seccion === 'estadistica');
    const posiciones = new Map(this.layout.widgetFlow().map((w, i) => [w.id, i]));
    return visibles.sort((a, b) => (posiciones.get(a.id) ?? Infinity) - (posiciones.get(b.id) ?? Infinity));
  });
  readonly puedeOrdenarEstadistica = computed(
    () => this.puedeVerEstadistica() && !this.layout.soloLectura() && this.caps.allows(P.dashboard.widget.orden.editar),
  );
  readonly hidden = this.edicion.ocultos;
  readonly widgetCreatorOpen = signal(false);
  readonly puedeCrearWidgetVisible = computed(
    () =>
      this.caps.allows(P.dashboard.widget.crear) &&
      !this.layout.soloLectura() &&
      (this.enEstadistica()
        ? this.tiposEstadisticos().length > 0
        : this.widgetTypeOptions().some((tipo) => tipo.value !== 'table')),
  );
  readonly hayGraficasRestringidas = computed(() =>
    this.edicion
      .all()
      .some(
        (widget) =>
          this.caps.allows(widget.capability ?? P.dashboard.widget.propios) && !this.edicion.permiteTipo(widget.type),
      ),
  );

  abrirCreadorDeWidget(): void {
    if (this.puedeCrearWidgetVisible()) this.widgetCreatorOpen.set(true);
  }
  private readonly opcionesDeGraficas = inject(OpcionesDeGraficas);
  readonly opcionDeWidget = (widget: Widget) => this.widgetOption(widget);
  readonly accountTypeOptions = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('dashboard.accountType.all') },
    { value: 'credit', label: this.i18n.t('dashboard.accountType.credit.plural') },
    { value: 'savings', label: this.i18n.t('dashboard.accountType.savings.plural') },
    { value: 'checking', label: this.i18n.t('dashboard.accountType.checking.plural') },
    { value: 'cash', label: this.i18n.t('dashboard.accountType.cash') },
    { value: 'wallet', label: this.i18n.t('dashboard.accountType.wallet.plural') },
    { value: 'other', label: this.i18n.t('dashboard.accountType.other.plural') },
  ]);
  readonly otherWidgetTypeOptions = computed<readonly UiOption[]>(() =>
    (
      [
        'indicator',
        'colorScale',
        'statusBars',
        'table',
        'flow',
        'trend',
        'categories',
        'accounts',
        'scatter',
        'donut',
        'stacked',
        'heatmap',
        'gauge',
        'histogram',
      ] as const
    )
      .filter((value) => this.edicion.permiteTipo(value))
      .map((value) => ({ value, label: this.i18n.t(`dashboard.widgetType.${value}`) })),
  );
  readonly widgetTypeOptions = computed<readonly UiOption[]>(() => [
    ...this.opcionesDeGraficas.tipos(),
    ...this.otherWidgetTypeOptions().map((opcion) => ({ ...opcion, description: this.i18n.t('charts.group.others') })),
  ]);

  readonly tiposEstadisticos = computed(() => {
    const tipos = new Set([
      'historicalDistribution',
      'historicalBand',
      'spendingCorrelation',
      'histogramBins',
      'boxplot',
      'scatterPoints',
      'impactMatrix',
      'matrix',
      'line',
      'multiLine',
      'waterfall',
      'pareto',
    ]);
    return this.opcionesDeGraficas
      .tipos()
      .map(({ value }) => value)
      .filter((tipo) => tipos.has(tipo));
  });

  readonly dimensionOptions = this.opcionesDeGraficas.dimensiones;

  readonly measureOptions = this.opcionesDeGraficas.medidas;

  isGeneric(type: WidgetType): boolean {
    return esGenerico(type);
  }
  needsDimension2(type: WidgetType): boolean {
    return TWO_DIMENSION_TYPES.includes(type);
  }
  esDelMotor(type: string): boolean {
    return TIPOS_DEL_MOTOR.has(type);
  }
  variantOptions(type: string): readonly UiOption[] {
    return this.opcionesDeGraficas.variantes(type);
  }
  readonly granularityOptions = this.opcionesDeGraficas.granularidades;
  needsGoal(type: WidgetType): boolean {
    return type === 'indicator' || type === 'colorScale';
  }
  readonly selectedMovement = computed(() => {
    const s = this.store.inspector();
    return s?.type === 'movement' ? this.store.movimiento(s.id) : undefined;
  });
  readonly columns = computed<TableColumn[]>(() => [
    { key: 'date', label: this.i18n.t('dashboard.detail.date') },
    { key: 'description', wrap: true, label: this.i18n.t('dashboard.table.description') },
    { key: 'category', label: this.i18n.t('dashboard.detail.category'), facet: true, visibleEn: ['ultra'] },
    { key: 'account', wrap: true, label: this.i18n.t('dashboard.detail.account'), facet: true },
    { key: 'amount', numerica: true, label: this.i18n.t('dashboard.chart.amountAxis') },
  ]);
  readonly rows = computed(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.movements()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((m) => ({
        id: m.id,
        date: m.date,
        description: m.description,
        category: m.category,
        categoryIcon: categorias.get(m.category)?.icon ?? 'tag',
        categoryColor: categorias.get(m.category)?.color ?? null,
        account: this.store.account(m.accountId)?.name,
        amount: this.store.money(m.amount),
        amountAbs: this.store.money(Math.abs(m.amount)),
        tipo: tipoDeMovimiento(m),
      }));
  });
  alPulsarPunto(widget: Widget, nombre: string) {
    this.alPulsarDimension(widget.dimension ?? 'category', nombre);
  }
  alPulsarDimension(dimension: Dimension, nombre: string) {
    if (dimension === 'category') return this.datos.alternarCategoria(nombre);
    if (dimension === 'account') {
      const cuenta = this.store.data().accounts.find((a) => a.name === nombre);
      if (cuenta) this.datos.alternarCuenta(cuenta.id);
      return;
    }
    const actual = this.seleccion();
    const misma = actual?.tipo === 'dimension' && actual.dimension === dimension && actual.label === nombre;
    this.seleccion.set(misma ? null : { tipo: 'dimension', dimension, label: nombre });
  }
  alPulsarHistograma(nombre: string) {
    if (this.seleccion()?.tipo === 'importe') return this.seleccion.set(null);
    const { etiquetas, ancho, cubetas } = this.cubetasDelHistograma();
    const indice = etiquetas.indexOf(nombre);
    if (indice < 0) return;
    const max = indice === cubetas - 1 ? Number.POSITIVE_INFINITY : (indice + 1) * ancho;
    this.seleccion.set({ tipo: 'importe', min: indice * ancho, max, label: nombre });
  }
  alPulsarMovimiento(nombre: string) {
    const movimiento = this.movements().find((m) => m.id === nombre);
    if (movimiento) this.inspect({ id: movimiento.id });
  }
  agregarWidget(widget: Widget): void {
    if (!this.puedeCrearWidgetVisible() || !this.edicion.permiteTipo(widget.type)) return;
    const estadistica = this.enEstadistica();
    if (
      estadistica &&
      (this.layout.soloLectura() || !this.puedeVerEstadistica() || !this.tiposEstadisticos().includes(widget.type))
    )
      return;
    this.edicion.agregar(estadistica ? { ...widget, seccion: 'estadistica' } : widget);
    this.widgetCreatorOpen.set(false);
    this.store.toast.set(this.i18n.t('dashboard.log.widgetAdded', { title: widget.title }));
  }
  tableRows(widget: Widget): Record<string, string>[] {
    return this.graficas.aggregate(widget).map((a) => ({ label: a.label, value: this.formatMeasure(a.value, widget) }));
  }
  readonly tableColumns = computed(() => [
    { key: 'label', label: this.i18n.t('dashboard.table.group') },
    { key: 'value', label: this.i18n.t('dashboard.table.value') },
  ]);
  inspect(row: Record<string, unknown>) {
    if (!this.caps.allows(P.dashboard.detalle.ver)) return;
    this.store.inspect('movement', String(row['id']));
  }
  typeLabel(type: string) {
    const etiquetas: Record<string, string> = {
      credit: this.i18n.t('dashboard.accountType.credit'),
      savings: this.i18n.t('dashboard.accountType.savings'),
      cash: this.i18n.t('dashboard.accountType.cash'),
      checking: this.i18n.t('dashboard.accountType.checking'),
      wallet: this.i18n.t('dashboard.accountType.wallet'),
      other: this.i18n.t('dashboard.accountType.other'),
    };
    return etiquetas[type] ?? type;
  }

  readonly seleccionDePeriodo = computed(() => deEscalaDelTablero(this.scale(), this.anchor()));
  cambiarSeleccionDePeriodo(seleccion: SeleccionDePeriodo): void {
    const escala = aEscalaDelTablero(seleccion);
    if (!escala) return;
    this.scale.set(escala.scale);
    this.anchor.set(escala.anchor);
  }

  readonly filtrosActivos = computed(
    () =>
      [this.accountId(), this.accountType(), this.globalCategory()].filter((valor) => valor !== 'all').length +
      (this.seleccion() ? 1 : 0),
  );

  readonly hoja = signal<'' | 'filtros' | 'personalizar' | 'mas'>('');
  abrirHoja(hoja: 'filtros' | 'personalizar' | 'mas'): void {
    this.hoja.set(hoja);
  }
  cerrarHoja(): void {
    this.hoja.set('');
  }

  readonly pestana = this.vista;
  elegirPestana(valor: string): void {
    if (valor === 'personalizar') {
      if (!this.puedePersonalizar()) return;
      this.cambiarVista('tablero');
      this.customizing.set(true);
      return;
    }
    this.customizing.set(false);
    this.cambiarVista(valor);
  }
  readonly opcionesDePestana = this.opcionesDeVista;

  private readonly resumenDeInicio: ResumenDeInicio = new ResumenDeInicio({
    escala: () => this.scale(),
    anchor: () => this.anchor(),
    historial: () => this.historial(),
    movements: () => this.movements(),
    timeline: () => this.timeline(),
    categoryDistribution: () => this.categoryDistribution(),
    tasaDeAhorro: () => this.tasaDeAhorro(),
    income: () => this.income(),
    expense: () => this.expense(),
    net: () => this.net(),
    periodoProvisional: () => this.datos.periodoProvisional(),
    periodoParcial: () => this.datos.periodoParcial(),
    nadaQueMostrar: () => this.nadaQueMostrar(),
    contextoDeGrafica: () => this.graficas.contextoDeGrafica(),
  });
  readonly cambioDeLaTasa = this.resumenDeInicio.cambioDeLaTasa;
  readonly cambioDeIngresos = this.resumenDeInicio.cambioDeIngresos;
  readonly cambioDeGastos = this.resumenDeInicio.cambioDeGastos;
  readonly cambioDelNeto = this.resumenDeInicio.cambioDelNeto;
  readonly serieDeIngresos = this.resumenDeInicio.serieDeIngresos;
  readonly serieDeGastos = this.resumenDeInicio.serieDeGastos;
  readonly serieDelNeto = this.resumenDeInicio.serieDelNeto;
  readonly pistaDeAhorro = this.resumenDeInicio.pistaDeAhorro;
  readonly verKpis = this.resumenDeInicio.verKpis;
  readonly visuales = this.resumenDeInicio.visuales;
  readonly puedeVerTendencia = this.resumenDeInicio.puedeVerTendencia;
  readonly cargandoSinDatos = this.resumenDeInicio.cargandoSinDatos;
  readonly periodoParcial = this.resumenDeInicio.periodoParcial;
  readonly tramos = this.resumenDeInicio.tramos;
  readonly flujoConDatos = this.resumenDeInicio.flujoConDatos;
  readonly tendenciaConDatos = this.resumenDeInicio.tendenciaConDatos;
  readonly tituloDelFlujo = this.resumenDeInicio.tituloDelFlujo;
  readonly graficaDelFlujo = this.resumenDeInicio.graficaDelFlujo;
  readonly graficaDeCategorias = this.resumenDeInicio.graficaDeCategorias;
  get presupuestos() {
    return this.resumenDeInicio.presupuestos;
  }
  readonly puedeEditarPresupuestos = this.resumenDeInicio.puedeEditarPresupuestos;
  readonly etiquetaDelMes = this.resumenDeInicio.etiquetaDelMes;
  readonly presupuestosParaTableta = this.resumenDeInicio.presupuestosParaTableta;
  readonly presupuestosVisibles = this.resumenDeInicio.presupuestosVisibles;
  readonly presupuestosOcultos = this.resumenDeInicio.presupuestosOcultos;
  readonly asegurarPresupuestos = this.resumenDeInicio.asegurarPresupuestos;
  readonly puedeVerRecientes = this.resumenDeInicio.puedeVerRecientes;
  readonly puedeVerMovimientos = this.resumenDeInicio.puedeVerMovimientos;
  readonly puedeAbrirDetalle = this.resumenDeInicio.puedeAbrirDetalle;
  readonly recientes = this.resumenDeInicio.recientes;
  readonly agruparRecientes = this.resumenDeInicio.agruparRecientes;
  readonly fechaCorta = this.resumenDeInicio.fechaCorta;
  readonly abrirMovimiento = this.resumenDeInicio.abrirMovimiento;

  dinero(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }
  numero(valor: number): string {
    return this.store.number(valor);
  }
  cifraCompacta(valor: number, umbral = 1_000_000): string {
    return Math.abs(valor) >= umbral ? compactMoney(valor, this.idioma()) : this.dinero(valor);
  }
  permite(permiso: string): boolean {
    return this.caps.allows(permiso);
  }
  readonly idioma = computed(() => this.store.preferences().locale);
  readonly saludo = computed(() =>
    this.i18n.t('dashboard.greeting', { name: this.store.user()?.name?.split(' ')?.[0] ?? '' }),
  );
  readonly disponible = computed(() => this.store.available());
  nombreDeCuenta(id: string): string | undefined {
    return this.store.account(id)?.name;
  }
  cerrarInspector(): void {
    this.store.inspector.set(null);
  }
}
