import { ESTADISTICA_BASE } from './dominio/estadistica-layout';
import type { TableColumn } from '@ui/data-table';
import { BudgetsStore, crearGastoPorCategoria, rangoDelMes } from '@features/budgets';
import { ClaseDeMovimiento, claseDeMovimiento, subtituloDeMovimiento, tipoDeMovimiento } from '@shared/movements';
import { filasDePresupuesto } from '@shared/presupuestos';
import { tasaDeAhorro as tasaDeAhorroDe } from '@shared/resumen-del-periodo';
import { compactMoney } from '@shared/utils';
import { lineasDeFlujo } from '@ui/chart';
import { opcionDeCategoriasDelResumen } from './dominio/graficas-fijas';
import { TipoDeImporte, agruparPorDia } from '@ui/fila-movimiento';
import { aEscalaDelTablero, deEscalaDelTablero, type SeleccionDePeriodo } from '@ui/selector-periodo/periodo';
import { tramosDirectos, tramosSemanales, variacionPorcentual } from './dominio/resumen-calculos';
import { DashboardPeriodo } from './periodo/dashboard-periodo';
import { Injectable, Injector, computed, effect, inject, runInInjectionContext, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { periodoDeLaEscala } from '@features/movements/dominio/filtros-por-url';
import { P } from '@core/modelo';
import { UiOption } from '@ui/select';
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
import { OpcionesDeGraficas, TIPOS_DEL_MOTOR, hayValoresNoNulos } from '@shared/graficas';

const KPI_HEIGHT = 110;
const PRESUPUESTOS_VISIBLES = 5;
const MAXIMO_DE_RECIENTES = 15;

export interface FilaReciente {
  id: string;
  date: string;
  description: string;
  category: string;
  account: string;
  icon: string;
  color: string | null;
  tipo: TipoDeImporte;
  clase: ClaseDeMovimiento;
  subtitulo: string;
  categoriaConocida: boolean;
  importe: string;
  confirmado: boolean;
}

const VISTAS_DEL_TABLERO = ['resumen', 'tablero', 'estadistica'] as const;
type VistaDelTablero = (typeof VISTAS_DEL_TABLERO)[number];

@Injectable()
export class DashboardFachada extends DashboardKpis {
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
    const periodo = periodoDeLaEscala(this.scale(), this.range().start);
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
  readonly kpiFlowVisible = computed(() => {
    const ocultos = this.layout.hiddenWidgets();
    return this.layout.kpiFlow().filter((item) => !ocultos.includes(item.id));
  });
  readonly kpisOcultos = computed(() => {
    const ocultos = this.layout.hiddenWidgets();
    return [
      ...this.fixedKpiItems().map((kpi) => ({ id: FIXED_KPI_PREFIX + kpi.key, label: kpi.label })),
      ...this.kpisPropios().map((kpi) => ({ id: CUSTOM_KPI_PREFIX + kpi.id, label: kpi.label })),
    ].filter((kpi) => ocultos.includes(kpi.id));
  });
  readonly hayOcultos = computed(() => this.hidden().length > 0 || this.kpisOcultos().length > 0);
  readonly kpiPorEliminar = signal<{ id: string; label: string } | null>(null);

  ocultarKpi(id: string): void {
    if (!this.caps.allows(P.dashboard.widget.deshabilitar)) return;
    const ocultos = this.layout.hiddenWidgets();
    if (!ocultos.includes(id)) this.layout.saveHiddenWidgets([...ocultos, id]);
  }
  mostrarKpi(id: string): void {
    if (!this.caps.allows(P.dashboard.widget.deshabilitar)) return;
    this.layout.saveHiddenWidgets(this.layout.hiddenWidgets().filter((oculto) => oculto !== id));
  }
  moverKpi(id: string, direccion: number): void {
    const visibles = this.kpiFlowVisible();
    const vecino = visibles[visibles.findIndex((item) => item.id === id) + direccion];
    if (vecino) this.soltarKpiPorId(id, vecino.id);
  }
  soltarKpi(desde: number, hasta: number): void {
    const visibles = this.kpiFlowVisible();
    if (visibles[desde] && visibles[hasta]) this.soltarKpiPorId(visibles[desde].id, visibles[hasta].id);
  }
  private soltarKpiPorId(origen: string, destino: string): void {
    const todos = this.layout.kpiFlow();
    this.layout.dropKpi(
      todos.findIndex((item) => item.id === origen),
      todos.findIndex((item) => item.id === destino),
    );
  }
  pedirEliminarKpi(customId: string): void {
    const kpi = this.kpisPropios().find((candidato) => candidato.id === customId);
    if (kpi) this.kpiPorEliminar.set({ id: kpi.id, label: kpi.label });
  }
  confirmarEliminarKpi(): void {
    const kpi = this.kpiPorEliminar();
    this.kpiPorEliminar.set(null);
    if (kpi) this.removeKpi(kpi.id);
  }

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

  readonly datos = new DatosDelTablero({
    dimensionKey: (movement, dimension) => this.dimensionKey(movement, dimension),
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
    return this.aggregate(widget).map((a) => ({ label: a.label, value: this.formatMeasure(a.value, widget) }));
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

  private readonly previo = computed(() => {
    const historial = this.historial();
    return historial.length > 1 ? historial[historial.length - 2] : null;
  });
  private readonly tasaPrevia = computed(() => {
    const previo = this.previo();
    const tasa = previo ? tasaDeAhorroDe(previo.income, previo.net) : null;
    return tasa === null ? null : Math.round(tasa);
  });
  readonly cambioDeLaTasa = computed(() => {
    const actual = this.tasaDeAhorro();
    const previa = this.tasaPrevia();
    return actual === null || previa === null ? null : variacionPorcentual(actual, previa);
  });
  readonly cambioDeIngresos = computed(() => variacionPorcentual(this.income(), this.previo()?.income ?? null));
  readonly cambioDeGastos = computed(() => variacionPorcentual(this.expense(), this.previo()?.expense ?? null));
  readonly cambioDelNeto = computed(() => variacionPorcentual(this.net(), this.previo()?.net ?? null));
  readonly serieDeIngresos = computed(() => this.historial().map((punto) => punto.income));
  readonly serieDeGastos = computed(() => this.historial().map((punto) => punto.expense));
  readonly serieDelNeto = computed(() => this.historial().map((punto) => punto.net));
  readonly pistaDeAhorro = computed(() => {
    const tasa = this.tasaDeAhorro();
    return `${this.i18n.t('summary.kpi.savings')}: ${tasa === null ? '—' : tasa + ' %'}`;
  });
  readonly verKpis = computed(() => ({
    ingresos: this.caps.allows(P.dashboard.kpi.ingresos),
    gastos: this.caps.allows(P.dashboard.kpi.gastos),
    balance: this.caps.allows(P.dashboard.kpi.balance),
  }));
  readonly visuales = computed(() => visualesDelResumen((permiso) => this.caps.allows(permiso)));
  readonly puedeVerTendencia = computed(() => this.caps.allows(P.dashboard.widget.tendencia));
  readonly cargandoSinDatos = computed(() => this.datos.cargandoPeriodo() && !this.movements().length);
  readonly periodoParcial = computed(() => !this.nadaQueMostrar() && this.datos.periodoParcial());

  readonly tramos = computed(() => {
    const puntos = this.timeline();
    return this.periodo.scale() === 'month'
      ? tramosSemanales(puntos, (inicio, fin) => this.i18n.t('summary.flow.week', { start: inicio, end: fin }))
      : tramosDirectos(puntos);
  });
  readonly flujoConDatos = computed(() =>
    hayValoresNoNulos(this.tramos().flatMap((tramo) => [tramo.ingresos, tramo.gastos, tramo.saldo])),
  );
  readonly tendenciaConDatos = computed(() => hayValoresNoNulos(this.timeline().map((punto) => punto.expense)));
  readonly tituloDelFlujo = computed(() =>
    this.i18n.t(this.periodo.scale() === 'month' ? 'summary.flow.title' : 'summary.flow.titleDirect'),
  );
  readonly graficaDelFlujo = computed(() => {
    const tramos = this.tramos();
    return lineasDeFlujo(
      this.temaGrafica.palette(),
      {
        etiquetas: tramos.map((tramo) => tramo.etiqueta),
        ingresos: tramos.map((tramo) => tramo.ingresos),
        gastos: tramos.map((tramo) => tramo.gastos),
        saldo: tramos.map((tramo) => tramo.saldo),
        nombres: {
          ingresos: this.i18n.t('summary.kpi.income'),
          gastos: this.i18n.t('summary.kpi.expense'),
          saldo: this.i18n.t('summary.flow.balance'),
        },
      },
      (valor) => this.store.money(valor),
      (valor) => compactMoney(valor, this.store.preferences().locale),
    );
  });
  readonly graficaDeCategorias = computed(() =>
    opcionDeCategoriasDelResumen(this.contextoDeGrafica(), this.categoryDistribution()),
  );

  private almacenDePresupuestos?: BudgetsStore;
  private readonly gastoDelMes = signal<ReturnType<typeof crearGastoPorCategoria> | null>(null);
  get presupuestos(): BudgetsStore {
    return (this.almacenDePresupuestos ??= this.inyector.get(BudgetsStore));
  }
  private readonly mesDelPresupuesto = computed(() => rangoDelMes(this.periodo.anchor()));
  private readonly presupuestoEnMesActual = computed(
    () => this.store.hoy().slice(0, 7) === this.mesDelPresupuesto().start.slice(0, 7),
  );
  private readonly mesDelPresupuestoAlCorte = computed(() => {
    const mes = this.mesDelPresupuesto();
    return this.presupuestoEnMesActual() ? { ...mes, end: this.store.hoy() } : mes;
  });
  readonly puedeEditarPresupuestos = computed(() => this.caps.allows(P.cuentas.categorias.editar));
  readonly etiquetaDelMes = computed(() =>
    new Intl.DateTimeFormat(this.store.preferences().locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${this.mesDelPresupuesto().start}T12:00:00Z`)),
  );
  private readonly filasDePresupuestos = computed(() =>
    filasDePresupuesto({
      categorias: this.store.categories(),
      presupuestos: this.presupuestos.items(),
      gastoPorCategoria: this.gastoDelMes()?.gastoPorCategoria() ?? new Map(),
      monedaBase: this.store.baseCurrency(),
      usoVigente: this.presupuestoEnMesActual(),
    }).filter((fila) => fila.estado !== null),
  );
  readonly presupuestosVisibles = computed(() => this.filasDePresupuestos().slice(0, PRESUPUESTOS_VISIBLES));
  readonly presupuestosOcultos = computed(() => Math.max(0, this.filasDePresupuestos().length - PRESUPUESTOS_VISIBLES));
  asegurarPresupuestos(): void {
    if (!this.visuales().presupuestos) return;
    if (!this.gastoDelMes()) {
      this.gastoDelMes.set(
        runInInjectionContext(this.inyector, () => crearGastoPorCategoria(this.mesDelPresupuestoAlCorte)),
      );
    }
    void this.presupuestos.asegurarCarga();
  }

  readonly puedeVerRecientes = computed(() => this.caps.allows(P.dashboard.tabla.ver));
  readonly puedeVerMovimientos = computed(() => this.caps.allows(P.movimientos.ver));
  readonly puedeAbrirDetalle = computed(() => this.caps.allows(P.dashboard.detalle.ver));
  readonly recientes = computed<FilaReciente[]>(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.movements()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAXIMO_DE_RECIENTES)
      .map((movimiento) => {
        const categoria = categorias.get(movimiento.category);
        return {
          id: movimiento.id,
          date: movimiento.date,
          description: movimiento.description,
          category: movimiento.category,
          account: this.store.account(movimiento.accountId)?.name ?? '',
          icon: categoria?.icon ?? 'tag',
          color: categoria?.color ?? null,
          tipo: tipoDeMovimiento(movimiento),
          clase: claseDeMovimiento(movimiento),
          subtitulo: subtituloDeMovimiento(
            movimiento,
            this.store.account(movimiento.accountId)?.name ?? '',
            categoria !== undefined,
          ),
          categoriaConocida: categoria !== undefined,
          importe: this.store.money(Math.abs(movimiento.amount)),
          confirmado: movimiento.status === 'confirmed',
        };
      });
  });
  agruparRecientes(filas: readonly FilaReciente[]) {
    return agruparPorDia(filas, this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    });
  }
  fechaCorta(fecha: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${fecha}T12:00:00Z`));
  }
  abrirMovimiento(id: string): void {
    if (this.puedeAbrirDetalle()) this.store.inspect('movement', id);
  }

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
