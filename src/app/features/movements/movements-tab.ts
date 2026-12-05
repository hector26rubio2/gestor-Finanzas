import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { sincronizarConLaUrl } from '@core/routing/url-state';
import { esCuentaValida, esPeriodoValido } from './filtros-por-url';
import { FormsModule } from '@angular/forms';
import { toCsv, downloadCsv, sumBy, addDaysToIso, addMonthsToIso } from '@core/utils';
import { TableZoneComponent } from '@ui/table-zone';
import { TAB_PAGE_HOST_CLASS } from '@shared/tab-page-layout';
import { DataTableComponent, FinTableCellDirective, TABLE_ALL_FIELDS, TableFilter } from '@ui/data-table';
import { SkeletonComponent } from '@ui/skeleton';
import { IndicadorComponent } from '@ui/indicador';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent, ChipFiltroComponent } from '@ui/chips';
import { CategoryIconComponent } from '@ui/category-icon';
import { FilaMovimientoComponent, TipoDeImporte, agruparPorDia } from '@ui/fila-movimiento';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { ListaYDetalleComponent } from '@ui/lista-y-detalle';
import { Pantalla, esEscritorio, type TamanoDePantalla } from '@ui/pantalla';
import {
  categoriasFrecuentes,
  filtrarPorCategoria,
  filtrarPorTexto,
  periodosRapidos,
  principalesCategoriasDeGasto,
} from './lista-movil';
import { IconComponent } from '@ui/icon/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { longestInstallmentDebt, recurringExpenseCount, topSpendingCategory } from './movement-insights';
import { UiOption, UiSelectComponent } from '@ui/select';
import { P } from '@core/session';
import { CAPABILITIES, AppStore, esGasto, esIngreso } from '@core/state';
import { I18nService } from '@core/i18n';
import type { Movement } from '@core/state';
import { monthRange } from '@core/api';
import {
  PERIODOS_DE_HISTORIA,
  Rango,
  crearHistoriaDeFlujo,
  crearMovimientosDelPeriodo,
  rangosMensuales,
  variacion,
} from '@shared/historia';
import { MovementsBookService } from '@shared/movements';
import { formatoDeTasaDeAhorro, resumenDeTotales } from '@shared/resumen-del-periodo';
import { HeaderActionsService } from '@shared/header-actions.service';
import { ImportarMovimientosComponent } from './importar/importar-movimientos';

export type MovementsKpi = 'income' | 'expense' | 'savings' | 'records' | 'recurring' | 'installments' | 'topCategory';

export function movementsKpiHintKey(kpi: MovementsKpi): string {
  return `movements.kpi.page.${kpi}.hint`;
}

const DIAS_MAXIMOS_DEL_RESUMEN = 3650;
const ID_DE_BUSQUEDA_MOVIL = 'busqueda-movil';
const CATEGORIAS_EN_CHIPS = 6;
const CATEGORIAS_EN_EL_PANEL = 5;
const ESPERA_DE_BUSQUEDA_MS = 400;
const FILAS_EN_MOVIL = 20;

export function tipoDeImporte(movimiento: Parameters<typeof esGasto>[0]): TipoDeImporte {
  if (esGasto(movimiento)) return 'gasto';
  if (esIngreso(movimiento)) return 'ingreso';
  return 'neutro';
}

export function columnasOcultasConDetalle(
  columnas: readonly { key: string; prioridad?: 1 | 2 | 3 }[],
  detalleAcoplado: boolean,
  tamano: TamanoDePantalla,
): string[] {
  if (!detalleAcoplado) return [];
  const secundarias = esEscritorio(tamano)
    ? columnas.filter((columna) => (columna.prioridad ?? 1) > 1).map((columna) => columna.key)
    : [];
  return ['account', ...secundarias];
}

export function kpisDesplegadosDeEntrada(tamano: TamanoDePantalla): boolean {
  return esEscritorio(tamano);
}

@Component({
  selector: 'app-movements-tab',
  imports: [
    CommonModule,
    FormsModule,
    DataTableComponent,
    FinTableCellDirective,
    IndicadorComponent,
    PanelDerechoComponent,
    PanelSeccionComponent,
    BarraDeAvanceComponent,
    ChipEstadoComponent,
    ChipFiltroComponent,
    CategoryIconComponent,
    FilaMovimientoComponent,
    PagerComponent,
    SearchFieldComponent,
    TableZoneComponent,
    UiSelectComponent,
    SkeletonComponent,
    IconComponent,
    HlmButton,
    ImportarMovimientosComponent,
  ],
  templateUrl: './movements-tab.html',
  host: { class: TAB_PAGE_HOST_CLASS },
})
export class MovementsTabComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly store = inject(AppStore);
  readonly book = inject(MovementsBookService);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly lista = inject(ListaYDetalleComponent, { optional: true });
  readonly compacto = computed(() => this.pantalla.tamano() === 'compacto');
  readonly ultra = computed(() => this.pantalla.tamano() === 'ultra');
  readonly kpisDesplegados = signal(kpisDesplegadosDeEntrada(this.pantalla.tamano()));
  readonly kpisEnUnaLinea = computed(
    () => this.pantalla.tamano() === 'compacto' || !this.kpisDesplegados() || (this.lista?.detalleAcoplado() ?? false),
  );
  readonly filaActivaId = computed(() => {
    const elegida = this.store.inspector();
    return elegida?.type === 'movement' ? elegida.id : null;
  });
  readonly columnasOcultas = computed(() =>
    columnasOcultasConDetalle(
      this.book.movementColumns(),
      this.lista?.detalleAcoplado() ?? false,
      this.pantalla.tamano(),
    ),
  );
  readonly netoMostrado = computed(() => this.ingresosMostrados() - this.gastosMostrados());
  private readonly capabilities = inject(CAPABILITIES);
  private readonly route = inject(ActivatedRoute);
  private readonly headerActions = inject(HeaderActionsService);
  readonly P = P;
  private readonly rangoDeIndicadores = computed<Rango>(() => {
    const periodo = this.store.period();
    const hoy = this.store.hoy();
    return periodo === 'all' ? { start: addMonthsToIso(hoy, -12), end: hoy } : monthRange(periodo);
  });
  private readonly delPeriodo = crearMovimientosDelPeriodo(this.rangoDeIndicadores);
  private readonly movimientosDeIndicadores = computed(() => {
    const cuenta = this.store.accountFilter();
    return this.delPeriodo.movimientos().filter((movimiento) => cuenta === 'all' || movimiento.accountId === cuenta);
  });
  readonly recurringExpenses = computed(() => recurringExpenseCount(this.movimientosDeIndicadores()));
  readonly longestDebt = computed(() => longestInstallmentDebt(this.movimientosDeIndicadores()));
  readonly topCategory = computed(() => topSpendingCategory(this.movimientosDeIndicadores()));
  private readonly rangos = computed(() => rangosMensuales(PERIODOS_DE_HISTORIA, this.store.hoy()));
  private readonly historia = crearHistoriaDeFlujo(this.rangos);
  private readonly rangoDelPeriodo = computed(() => {
    const periodo = this.store.period();
    const hoy = this.store.hoy();
    return [
      periodo === 'all' ? { start: addDaysToIso(hoy, -DIAS_MAXIMOS_DEL_RESUMEN), end: hoy } : monthRange(periodo),
    ];
  });
  private readonly totalDelPeriodo = crearHistoriaDeFlujo(this.rangoDelPeriodo);
  readonly totalesDelServidor = computed(() => {
    const sinFiltros = this.store.accountFilter() === 'all' && !this.book.pinned().length;
    const punto = this.totalDelPeriodo()[0];
    return sinFiltros && punto && !punto.movs ? punto : null;
  });
  readonly ingresosMostrados = computed(
    () => this.store.remoteMovementTotals()?.income ?? this.totalesDelServidor()?.income ?? this.store.income(),
  );
  readonly gastosMostrados = computed(
    () => this.store.remoteMovementTotals()?.expense ?? this.totalesDelServidor()?.expense ?? this.store.expense(),
  );
  readonly tasaDeAhorroMostrada = computed(() =>
    formatoDeTasaDeAhorro(resumenDeTotales(this.ingresosMostrados(), this.gastosMostrados()).tasaDeAhorro),
  );
  readonly registrosMostrados = computed(() => this.store.remoteMovementTotal());
  readonly historiaEtiqueta = computed(() => this.i18n.t('kpi.history.month', { count: PERIODOS_DE_HISTORIA }));
  readonly variacion = variacion;
  private serieLocal(valor: (movs: readonly Movement[]) => number): number[] {
    const historia = this.historia();
    return historia.every((punto) => punto.movs) ? historia.map((punto) => valor(punto.movs ?? [])) : [];
  }
  readonly incomeSeries = computed(() => this.historia().map((punto) => punto.income));
  readonly expenseSeries = computed(() => this.historia().map((punto) => punto.expense));
  readonly recordsSeries = computed(() => this.serieLocal((movs) => movs.length));
  readonly recurringSeries = computed(() =>
    this.serieLocal((movs) => movs.filter((m) => !!m.recurring && m.kind === 'expense').length),
  );
  readonly installmentsSeries = computed(() =>
    this.serieLocal((movs) =>
      sumBy(
        movs.filter((m) => !!m.installmentTotal),
        (m) => Math.abs(m.amount),
      ),
    ),
  );
  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  hintDe(kpi: MovementsKpi): string {
    const totalesExactos = this.store.remoteMovementTotals() ?? this.totalesDelServidor();
    if (totalesExactos && (kpi === 'income' || kpi === 'expense')) return 'movements.kpi.selectionHint';
    if (kpi === 'records') return 'movements.kpi.selectionHint';
    return movementsKpiHintKey(kpi);
  }
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly importarAbierto = signal(false);

  private claveDelListado = this.claveActual();

  constructor() {
    sincronizarConLaUrl('periodo', this.store.period, 'all', esPeriodoValido);
    sincronizarConLaUrl('cuenta', this.store.accountFilter, 'all', esCuentaValida);
    const parametros = toSignal(this.route.queryParamMap);
    effect(() => {
      const mapa = parametros();
      if (!mapa || mapa.has('cuenta')) return;
      if (untracked(this.store.accountFilter) !== 'all') this.store.accountFilter.set('all');
    });
    effect(() => {
      const clave = this.claveActual();
      untracked(() => {
        if (clave === this.claveDelListado) return;
        this.claveDelListado = clave;
        void this.book.loadMovementPage(1);
      });
    });
    effect(() => {
      const size =
        this.pantalla.tamano() === 'compacto' ? FILAS_EN_MOVIL : this.pantalla.tamano() === 'medio' ? 10 : 25;
      if (untracked(this.store.remoteMovementSize) === size) return;
      untracked(() => this.book.changeMovementPageSize(size));
    });
  }

  private claveActual(): string {
    return `${this.store.period()}|${this.store.accountFilter()}`;
  }

  ngOnInit(): void {
    this.headerActions.exportMovements.set(() => this.exportMovements());
    this.headerActions.importMovements.set(() => this.importarAbierto.set(true));
  }
  ngOnDestroy(): void {
    clearTimeout(this.temporizadorDeBusqueda);
    this.headerActions.exportMovements.set(null);
    this.headerActions.importMovements.set(null);
    const habiaCuenta = this.store.accountFilter() !== 'all';
    const habiaFiltrosFijados = this.book.pinned().length > 0;
    if (habiaCuenta) this.store.accountFilter.set('all');
    if (habiaFiltrosFijados) this.book.pinned.set([]);
    if (habiaCuenta || habiaFiltrosFijados) void this.book.loadMovementPage(1);
  }

  readonly periodYear = computed(() => (this.store.period() === 'all' ? 'all' : this.store.period().slice(0, 4)));
  readonly periodMonth = computed(() => this.store.period().slice(5, 7) || 'all');
  readonly yearOptions = computed<readonly UiOption[]>(() => {
    const actual = new Date().getFullYear();
    const conDatos = this.store
      .data()
      .movements.map((m) => Number(m.date.slice(0, 4)))
      .filter(Boolean);
    const primero = Math.min(actual - 10, ...conDatos);
    const anios = Array.from({ length: actual - primero + 1 }, (_, indice) => String(actual - indice));
    return [
      { value: 'all', label: this.i18n.t('movements.filters.period.allYears') },
      ...anios.map((anio) => ({ value: anio, label: anio })),
    ];
  });
  readonly monthOptions = computed<readonly UiOption[]>(() => {
    const formatter = new Intl.DateTimeFormat(this.store.preferences().locale, { month: 'long' });
    const meses = Array.from({ length: 12 }, (_, indice) => {
      const texto = formatter.format(new Date(2000, indice, 1, 12));
      return {
        value: String(indice + 1).padStart(2, '0'),
        label: texto.charAt(0).toLocaleUpperCase() + texto.slice(1),
      };
    });
    return [{ value: 'all', label: this.i18n.t('movements.filters.period.wholeYear') }, ...meses];
  });

  setPeriodYear(anio: string): void {
    const mes = this.periodMonth();
    this.store.period.set(anio === 'all' ? 'all' : mes === 'all' ? anio : `${anio}-${mes}`);
    this.loadMovementPage(1);
  }

  setPeriodMonth(mes: string): void {
    const anio = this.periodYear();
    if (anio === 'all') return;
    this.store.period.set(mes === 'all' ? anio : `${anio}-${mes}`);
    this.loadMovementPage(1);
  }
  readonly busqueda = signal('');
  readonly categoriaElegida = signal<string | null>(null);
  readonly otroPeriodoAbierto = signal(false);
  private temporizadorDeBusqueda: ReturnType<typeof setTimeout> | undefined;
  readonly periodosDeChips = computed(() =>
    periodosRapidos(this.store.hoy()).map((rapido) => ({
      ...rapido,
      label: this.i18n.t(`movements.chips.period.${rapido.id}`),
    })),
  );
  private readonly movimientosCargados = computed(() => this.book.movementRows().map((fila) => fila.raw));
  readonly categoriasDeChips = computed(() => categoriasFrecuentes(this.movimientosCargados(), CATEGORIAS_EN_CHIPS));
  private readonly categoriasPorNombre = computed(
    () => new Map(this.store.categories().map((categoria) => [categoria.name, categoria])),
  );
  readonly movimientosMoviles = computed(() =>
    filtrarPorTexto(filtrarPorCategoria(this.book.movementRows(), this.categoriaElegida()), this.busqueda()).map(
      (fila) => fila.raw,
    ),
  );
  readonly gruposMoviles = computed(() =>
    agruparPorDia(this.movimientosMoviles(), this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    }),
  );
  readonly categoriasDelPanel = computed(() =>
    principalesCategoriasDeGasto(this.movimientosCargados(), CATEGORIAS_EN_EL_PANEL).map((fila) => ({
      ...fila,
      color: this.categoriasPorNombre().get(fila.category)?.color ?? null,
    })),
  );
  readonly etiquetaDelPeriodo = computed(() => {
    const periodo = this.store.period();
    if (periodo === 'all') return this.i18n.t('movements.chips.period.todo');
    if (periodo.length === 4) return periodo;
    const fecha = new Date(`${periodo}-01T12:00:00Z`);
    const texto = new Intl.DateTimeFormat(this.store.preferences().locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(fecha);
    return texto.charAt(0).toLocaleUpperCase() + texto.slice(1);
  });

  readonly desdeMovil = computed(() =>
    this.store.remoteMovementTotal() ? (this.store.remoteMovementPage() - 1) * this.store.remoteMovementSize() + 1 : 0,
  );
  readonly hastaMovil = computed(() =>
    Math.min(this.store.remoteMovementPage() * this.store.remoteMovementSize(), this.store.remoteMovementTotal()),
  );

  iconoDe(categoria: string): string {
    return this.categoriasPorNombre().get(categoria)?.icon ?? 'tag';
  }
  colorDe(categoria: string): string | null {
    return this.categoriasPorNombre().get(categoria)?.color ?? null;
  }
  tipoDe(movimiento: Movement): TipoDeImporte {
    return tipoDeImporte(movimiento);
  }
  importeDe(movimiento: Movement): string {
    return this.store.money(Math.abs(movimiento.amount));
  }
  abrirMovimiento(id: string): void {
    this.book.inspectMovement({ id });
  }
  elegirPeriodo(periodo: string): void {
    this.store.period.set(periodo);
    this.loadMovementPage(1);
  }
  elegirCategoria(categoria: string | null): void {
    this.categoriaElegida.set(categoria);
  }
  buscar(texto: string): void {
    this.busqueda.set(texto);
    clearTimeout(this.temporizadorDeBusqueda);
    const espera = texto.trim() ? ESPERA_DE_BUSQUEDA_MS : 0;
    this.temporizadorDeBusqueda = setTimeout(() => this.fijarBusqueda(texto.trim()), espera);
  }
  private fijarBusqueda(texto: string): void {
    const otros = this.book.pinned().filter((filtro) => filtro.id !== ID_DE_BUSQUEDA_MOVIL);
    const busqueda: TableFilter[] = texto ? [{ id: ID_DE_BUSQUEDA_MOVIL, field: TABLE_ALL_FIELDS, value: texto }] : [];
    this.book.pinned.set([...otros, ...busqueda]);
    this.loadMovementPage(1);
  }
  ngAfterViewInit(): void {
    if (this.route.snapshot.queryParamMap.get('focus') === 'search')
      queueMicrotask(() => this.host.nativeElement.querySelector<HTMLInputElement>('[role=search] input')?.focus());
  }

  loadMovementPage(page: number): void {
    if (page === 1) this.claveDelListado = this.claveActual();
    void this.book.loadMovementPage(page);
  }
  changeMovementPageSize(size: number): void {
    this.book.changeMovementPageSize(size);
  }
  exportMovements(): void {
    if (!this.can(P.movimientos.exportar)) return;
    const filas = this.book.movementRows();
    downloadCsv(
      `finanzas-movimientos-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        filas,
        this.book.movementColumns().map((columna) => ({
          header: columna.label,
          value: (fila: Record<string, unknown>) => fila[columna.key],
        })),
      ),
    );
    this.store.toast.set(this.i18n.t('movements.exportToast', { count: filas.length }));
  }
}
