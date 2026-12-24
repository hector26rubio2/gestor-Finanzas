import { DestroyRef, ElementRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { periodRange } from '@core/api/shared-api-types';
import { FinanceApiClient, type ApiProjectedOccurrence } from '@core/api';
import { firstValueFrom } from 'rxjs';
import { esFechaOcurridaValida } from '@features/calendar/dominio/fecha-de-ocurrencia';
import { EjecucionDelPlanApi } from '@features/planning/componentes/ejecucion-del-plan.api';
import { objetivoDelPendiente, pendientesDelPlan } from './dominio/pendientes-del-plan';
import { I18nService } from '@core/i18n';
import { CompromisosService, ordenarCompromisos, type Compromiso } from '@core/compromisos';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, FEATURES, MovementCommands, Movement, clasificar } from '@core/state';
import { puedeReversar } from '@core/state/operacion/reverso';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import {
  addDaysToIso,
  addMonthsToIso,
  downloadCsv,
  sumBy,
  toCsv,
  todayIso,
  parseMoney,
  textoSeguroParaCsv,
} from '@core/utils';
import { AccionDeCabecera, HeaderActionsService, OpcionDeCabecera } from '@shared/header-actions.service';
import {
  PERIODOS_DE_HISTORIA,
  Rango,
  crearHistoriaDeFlujo,
  crearMovimientosDelPeriodo,
  rangosMensuales,
  variacion,
} from '@shared/historia';
import { PresentadorDeCompromisos } from '@shared/compromisos';
import { MovementsBookService } from '@shared/movements';
import { categoriasFrecuentes } from '@shared/movements/categorias-frecuentes';
import { compactMoney } from '@shared/utils';
import { formatoDeTasaDeAhorro, resumenDeTotales } from '@shared/resumen-del-periodo';
import { TABLE_ALL_FIELDS, TableFilter, TableRow } from '@ui/data-table';
import { TipoDeImporte, agruparPorDia, etiquetaDeDia } from '@ui/fila-movimiento';
import { ListaYDetalleComponent } from '@ui/lista-y-detalle';
import { Pantalla, esEscritorio, type TamanoDePantalla } from '@ui/pantalla';
import { UiOption } from '@ui/select';
import { SeleccionDePeriodo, aPeriodoDeMovimientos, deMovimientos } from '@ui/selector-periodo/periodo';
import { esCuentaValida, esPeriodoValido } from './dominio/filtros-por-url';
import { idVigente } from './dominio/seleccion-de-lista';
import {
  TipoFiltrado,
  cifraDelResumen,
  filtrarPorCategoria,
  filtrarPorTexto,
  filtrarPorTipo,
  periodosRapidos,
  principalesCategoriasDeGasto,
} from './dominio/filtros-de-lista';
import { longestInstallmentDebt, recurringExpenseCount, topSpendingCategory } from './dominio/movement-insights';

export type MovementsKpi = 'income' | 'expense' | 'savings' | 'records' | 'recurring' | 'installments' | 'topCategory';

export function movementsKpiHintKey(kpi: MovementsKpi): string {
  return `movements.kpi.page.${kpi}.hint`;
}

const DIAS_DE_COMPROMISOS = 14;
const DIAS_DE_COMPROMISOS_EN_ULTRA = 30;
const DIAS_MAXIMOS_DEL_RESUMEN = 3650;
const ID_DE_BUSQUEDA_MOVIL = 'busqueda-movil';
const CATEGORIAS_EN_CHIPS = 6;
const CATEGORIAS_EN_EL_PANEL = 5;
const ESPERA_DE_BUSQUEDA_MS = 400;
const FILAS_EN_MOVIL = 20;
const FILAS_EN_TABLETA_ANGOSTA = 10;
const FILAS_POR_DEFECTO = 25;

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

const COLUMNAS_OCULTAS_EN_ESCRITORIO = ['product', 'effect', 'financing'];

export function columnasConOcultasPorDefecto<T extends { key: string; hidden?: boolean }>(
  columnas: readonly T[],
  tamano: TamanoDePantalla,
): T[] {
  return columnas.map((columna) =>
    esEscritorio(tamano) &&
    COLUMNAS_OCULTAS_EN_ESCRITORIO.includes(columna.key) &&
    (tamano !== 'ultra' || columna.key !== 'financing')
      ? { ...columna, hidden: true }
      : columna,
  );
}

export function filasDeLaPagina(tamano: TamanoDePantalla): number {
  if (tamano === 'compacto') return FILAS_EN_MOVIL;
  return tamano === 'medio' ? FILAS_EN_TABLETA_ANGOSTA : FILAS_POR_DEFECTO;
}

export function enfocarBusquedaSiPiden(raiz: HTMLElement, fachada: MovementsFachada): void {
  if (!fachada.pideEnfocarBusqueda()) return;
  queueMicrotask(() => raiz.querySelector<HTMLInputElement>('[role=search] input')?.focus());
}

@Injectable()
export class MovementsFachada {
  private readonly store = inject(AppStore);
  private readonly book = inject(MovementsBookService);
  private readonly comandos = inject(MovementCommands);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  private readonly features = inject(FEATURES);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly route = inject(ActivatedRoute);
  private readonly headerActions = inject(HeaderActionsService);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef, { optional: true });
  private readonly lista = inject(ListaYDetalleComponent, { optional: true });
  readonly orientacion = this.pantalla.orientacion;
  readonly dispositivo = this.pantalla.dispositivo;
  private readonly compromisos = inject(CompromisosService);
  private readonly presentadorDeCompromisos = inject(PresentadorDeCompromisos);
  private readonly ejecucionDelPlan = inject(EjecucionDelPlanApi);
  readonly consultandoCompromisos = computed(
    () => this.compromisos.consultando() || this.ejecucionDelPlan.consultando(),
  );
  readonly falloPendientesDelPlan = this.ejecucionDelPlan.fallo;
  recargarPendientesDelPlan(): void {
    void this.ejecucionDelPlan.actualizarVisibles();
  }
  readonly compromisosPendientes = computed(() => {
    const dias = this.pantalla.dispositivo() === 'ultra' ? DIAS_DE_COMPROMISOS_EN_ULTRA : DIAS_DE_COMPROMISOS;
    const cuenta = this.store.accountFilter();
    const lista = ordenarCompromisos([
      ...this.compromisos.proximos(dias),
      ...pendientesDelPlan(this.ejecucionDelPlan.acciones(), this.store.hoy()),
    ]).filter((compromiso) => cuenta === 'all' || compromiso.cuentaId === cuenta);
    return this.presentadorDeCompromisos.presentarTodos(lista);
  });
  objetivoDelPendiente(compromiso: Compromiso) {
    return objetivoDelPendiente(this.ejecucionDelPlan.acciones(), compromiso.origenId);
  }
  importeDeOcurrencia(item: ApiProjectedOccurrence): string {
    return this.store.money(parseMoney(item.amount), item.amount.currency);
  }
  ocurrenciaPendiente(compromiso: Compromiso) {
    return this.can(P.calendario.proyecciones.crear) ? this.compromisos.ocurrenciaPendiente(compromiso) : undefined;
  }
  async confirmarRecurrente(item: ApiProjectedOccurrence, occurredOn?: string): Promise<boolean> {
    if (!this.can(P.calendario.proyecciones.crear) || (occurredOn !== undefined && !esFechaOcurridaValida(occurredOn)))
      return false;
    const vigente = this.compromisos
      .todos()
      .find((c) => c.tipo === 'recurrente' && c.origenId === item.recurrence.id && c.fecha === item.occurrence);
    if (!vigente || !this.ocurrenciaPendiente(vigente)) return false;
    try {
      await firstValueFrom(
        this.apiParaRecurrentes.materializeRecurrence(item.recurrence.id, {
          occurrence: item.occurrence,
          idempotencyKey: crypto.randomUUID(),
          ...(occurredOn !== undefined ? { occurredOn } : {}),
        }),
      );
      this.store.toast.set(this.i18n.t('calendar.agenda.materialized'));
      this.compromisos.recargar();
      this.store.invalidarListadoDeMovimientos();
      await this.book.loadMovementPage(1);
      return true;
    } catch (error) {
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('calendar.agenda.materializeFailed'));
      return false;
    }
  }
  private readonly apiParaRecurrentes = inject(FinanceApiClient);
  abrirCompromiso(compromiso: Compromiso): void {
    this.presentadorDeCompromisos.abrir(compromiso, true);
  }
  readonly P = P;
  readonly variacion = variacion;

  readonly kpisDesplegados = signal(false);
  readonly importarAbierto = signal(false);
  readonly filtrosAbiertos = signal(false);
  readonly busqueda = signal('');
  readonly categoriaElegida = signal<string | null>(null);
  readonly contraparteElegida = signal<string | null>(null);
  readonly prestamoElegido = signal<string | null>(null);
  readonly inversionElegida = signal<string | null>(null);
  private readonly inversionesDisponibles = computed(() =>
    this.can(P.patrimonio.ver) ? this.store.data().investments : [],
  );
  readonly opcionesDeInversion = computed<UiOption[]>(() => [
    { value: '', label: this.i18n.t('movements.filters.investmentUnfiltered') },
    ...(this.inversionesDisponibles().length > 1
      ? [{ value: 'cualquier', label: this.i18n.t('movements.filters.investmentAny') }]
      : []),
    ...this.inversionesDisponibles()
      .map((inversion) => ({ value: inversion.id, label: inversion.name, description: inversion.currency }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ]);
  private readonly posicionesFiltradas = computed(() => {
    const elegida = this.inversionElegida();
    if (!elegida || !this.can(P.patrimonio.ver)) return [];
    if (elegida !== 'cualquier') return [elegida];
    const ids = this.inversionesDisponibles()
      .map((inversion) => inversion.id)
      .sort();
    return ids.length ? ids : ['00000000-0000-0000-0000-000000000000'];
  });
  elegirInversion(valor: string): void {
    this.inversionElegida.set(valor || null);
    if (valor) this.tipoElegido.set('todos');
  }
  readonly opcionesDeContraparte = computed<UiOption[]>(() => [
    { value: '', label: this.i18n.t('movements.filters.counterpartyAll') },
    ...this.store
      .data()
      .people.map((persona) => ({
        value: persona.id,
        label: persona.name,
        description: this.i18n.t(persona.kind === 'institution' ? 'people.kind.institution' : 'people.kind.person'),
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ]);
  readonly opcionesDePrestamo = computed<UiOption[]>(() => [
    { value: '', label: this.i18n.t('movements.filters.loanAll') },
    ...(this.compromisos.obligaciones.valor() ?? [])
      .filter(
        (deuda) =>
          deuda.terms?.product != null &&
          deuda.terms.product > 0 &&
          (!this.contraparteElegida() || deuda.counterparty.id === this.contraparteElegida()),
      )
      .map((deuda) => ({
        value: deuda.id,
        label: deuda.description?.trim() || deuda.counterparty.name,
        description: deuda.counterparty.name + ' · ' + deuda.openedOn,
      })),
  ]);
  elegirContraparte(valor: string): void {
    this.contraparteElegida.set(valor || null);
    this.prestamoElegido.set(null);
  }
  elegirPrestamo(valor: string): void {
    this.prestamoElegido.set(valor || null);
    if (valor) this.tipoElegido.set('todos');
  }
  readonly tipoElegido = signal<TipoFiltrado>('todos');
  readonly seleccion = signal<SeleccionDePeriodo>(deMovimientos(this.store.period(), this.store.hoy()));
  readonly sinPeriodo = computed(() => this.store.period() === 'all');
  readonly periodo = this.store.period.asReadonly();
  readonly cuentaFiltrada = this.store.accountFilter.asReadonly();
  readonly pagina = this.store.remoteMovementPage.asReadonly();
  readonly tamanoDePagina = this.store.remoteMovementSize.asReadonly();
  readonly total = this.store.remoteMovementTotal.asReadonly();
  readonly cargando = this.book.movementsLoading.asReadonly();
  readonly errorDeCarga = this.book.errorDeCarga.asReadonly();
  private readonly elegido = signal<string | null>(null);
  readonly seleccionado = computed(() =>
    idVigente(
      this.movimientosVisibles().map((movimiento) => movimiento.id),
      this.elegido(),
    ),
  );
  readonly movimientoElegido = computed(
    () => this.movimientosVisibles().find((movimiento) => movimiento.id === this.seleccionado()) ?? null,
  );
  readonly periodosRapidos = computed(() =>
    this.periodosDeChips().map((periodo) => ({ value: periodo.periodo, label: periodo.label })),
  );

  readonly filaActivaId = computed(() => {
    const elegida = this.store.inspector();
    return elegida?.type === 'movement' ? elegida.id : null;
  });
  readonly columnasDeLaTabla = computed(() =>
    columnasConOcultasPorDefecto(this.book.movementColumns(), this.pantalla.tamano()),
  );
  readonly columnasOcultas = computed(() =>
    columnasOcultasConDetalle(
      this.book.movementColumns(),
      this.lista?.detalleAcoplado() ?? false,
      this.pantalla.tamano(),
    ),
  );

  private readonly rangoDeIndicadores = computed<Rango>(() => {
    const periodo = this.store.period();
    const hoy = this.store.hoy();
    return periodo === 'all' ? { start: addMonthsToIso(hoy, -12), end: hoy } : periodRange(periodo);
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
      periodo === 'all' ? { start: addDaysToIso(hoy, -DIAS_MAXIMOS_DEL_RESUMEN), end: hoy } : periodRange(periodo),
    ];
  });
  private readonly totalDelPeriodo = crearHistoriaDeFlujo(this.rangoDelPeriodo);
  readonly flujoDeCuentas = computed(() =>
    this.book.errorDeCarga() ? null : (this.store.remoteMovementTotals()?.flujoDeCuentas ?? null),
  );
  readonly flujoDeCuentasCargando = this.book.movementsLoading.asReadonly();

  readonly totalesDelServidor = computed(() => {
    const sinFiltros =
      this.store.accountFilter() === 'all' &&
      !this.book.pinned().length &&
      this.tipoElegido() === 'todos' &&
      !this.categoriaElegida() &&
      !this.contraparteElegida() &&
      !this.prestamoElegido() &&
      !this.inversionElegida();
    const punto = this.totalDelPeriodo()[0];
    return sinFiltros && punto && !punto.movs ? punto : null;
  });

  private readonly movimientosCargados = computed(() => this.book.movementRows().map((fila) => fila.raw));
  readonly ingresosMostrados = computed(
    () => this.store.remoteMovementTotals()?.income ?? this.totalesDelServidor()?.income ?? this.store.income(),
  );
  readonly gastosMostrados = computed(
    () => this.store.remoteMovementTotals()?.expense ?? this.totalesDelServidor()?.expense ?? this.store.expense(),
  );
  readonly netoMostrado = computed(() => this.ingresosMostrados() - this.gastosMostrados());
  readonly tasaDeAhorroMostrada = computed(() =>
    formatoDeTasaDeAhorro(resumenDeTotales(this.ingresosMostrados(), this.gastosMostrados()).tasaDeAhorro),
  );
  readonly registrosMostrados = computed(
    () => this.store.remoteMovementTotals()?.activeCount ?? this.store.remoteMovementTotal(),
  );
  readonly historiaEtiqueta = computed(() => this.i18n.t('kpi.history.month', { count: PERIODOS_DE_HISTORIA }));

  private serieLocal(valor: (movs: readonly Movement[]) => number): number[] {
    const historia = this.historia();
    return historia.every((punto) => punto.movs) ? historia.map((punto) => valor(punto.movs ?? [])) : [];
  }
  readonly incomeSeries = computed(() => this.historia().map((punto) => punto.income));
  readonly expenseSeries = computed(() => this.historia().map((punto) => punto.expense));
  readonly recordsSeries = computed(() =>
    this.serieLocal((movs) => movs.filter((m) => !m.anulado && !m.esReverso).length),
  );
  readonly recurringSeries = computed(() => this.serieLocal(recurringExpenseCount));
  readonly installmentsSeries = computed(() =>
    this.serieLocal((movs) =>
      sumBy(
        movs.filter((m) => !!m.installmentTotal && !m.anulado),
        (m) => Math.abs(m.amount),
      ),
    ),
  );

  readonly periodosDeChips = computed(() =>
    periodosRapidos(this.store.hoy()).map((rapido) => ({
      ...rapido,
      label: this.i18n.t(`movements.chips.period.${rapido.id}`),
    })),
  );
  readonly categoriasDeChips = computed(() => categoriasFrecuentes(this.movimientosCargados(), CATEGORIAS_EN_CHIPS));
  private readonly categoriasPorNombre = computed(
    () => new Map(this.store.categories().map((categoria) => [categoria.name, categoria])),
  );
  readonly filasVisibles = computed(() =>
    filtrarPorTipo(filtrarPorCategoria(this.book.movementRows(), this.categoriaElegida()), this.tipoElegido()),
  );
  readonly movimientosVisibles = computed(() =>
    filtrarPorTexto(this.filasVisibles(), this.busqueda()).map((fila) => fila.raw),
  );
  private readonly opcionDeAgruparPorDia = signal<boolean | null>(null);
  readonly agruparPorDia = computed(() => this.dispositivo() === 'tableta' || (this.opcionDeAgruparPorDia() ?? true));
  private readonly _diasContraidos = signal<ReadonlySet<string>>(new Set());
  readonly diasContraidos = this._diasContraidos.asReadonly();

  alternarAgruparPorDia(): void {
    this.opcionDeAgruparPorDia.set(!this.agruparPorDia());
  }

  alternarDia(fecha: string): void {
    this._diasContraidos.update((actuales) => {
      const siguientes = new Set(actuales);
      if (siguientes.has(fecha)) siguientes.delete(fecha);
      else siguientes.add(fecha);
      return siguientes;
    });
  }

  etiquetaDelDia(fecha: string): string {
    return etiquetaDeDia(fecha, this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    });
  }

  readonly agruparFilaPorDia = (fila: TableRow) => {
    const fecha = fila['dateIso'];
    return typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)
      ? { clave: fecha, etiqueta: this.etiquetaDelDia(fecha) }
      : null;
  };

  readonly gruposDeDias = computed(() =>
    agruparPorDia(this.movimientosVisibles(), this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    }),
  );
  readonly hayFiltrosLocales = computed(
    () =>
      !!this.busqueda() ||
      !!this.categoriaElegida() ||
      !!this.contraparteElegida() ||
      !!this.prestamoElegido() ||
      !!this.inversionElegida() ||
      this.tipoElegido() !== 'todos',
  );
  readonly categoriasDelPanel = computed(() =>
    principalesCategoriasDeGasto(this.movimientosCargados(), CATEGORIAS_EN_EL_PANEL).map((fila) => ({
      ...fila,
      color: this.categoriasPorNombre().get(fila.category)?.color ?? null,
    })),
  );
  readonly opcionesDeCuenta = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('movements.filters.accountType.all') },
    ...this.store.data().accounts.map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  ]);
  readonly opcionesDeCuentaEnHoja = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('movements.filters.allAccounts') },
    ...this.store.data().accounts.map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  ]);
  readonly categoriasDeLaHoja = computed(() => categoriasFrecuentes(this.movimientosCargados(), Infinity));
  readonly categoriasDeLaHojaEnLista = computed(() => this.categoriasDeLaHoja().length > CATEGORIAS_EN_CHIPS);
  readonly opcionesDeCategoriaEnHoja = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('movements.chips.category.all') },
    ...this.categoriasDeLaHoja().map((categoria) => ({ value: categoria, label: categoria })),
  ]);
  readonly opcionesDeCategoria = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('movements.chips.category.all') },
    ...this.categoriasDeChips().map((categoria) => ({ value: categoria, label: categoria })),
  ]);
  readonly opcionesDeTipo = computed(() => [
    { value: 'todos', label: this.i18n.t('movements.filters.type.all') },
    { value: 'ingreso', label: this.i18n.t('movements.filters.type.income') },
    { value: 'gasto', label: this.i18n.t('movements.filters.type.expense') },
  ]);
  readonly filtrosActivos = computed(
    () =>
      (this.categoriaElegida() ? 1 : 0) +
      (this.contraparteElegida() ? 1 : 0) +
      (this.prestamoElegido() ? 1 : 0) +
      (this.inversionElegida() ? 1 : 0) +
      (this.tipoElegido() !== 'todos' ? 1 : 0) +
      (this.store.accountFilter() !== 'all' ? 1 : 0),
  );

  readonly desdeMovil = computed(() =>
    this.store.remoteMovementTotal() ? (this.store.remoteMovementPage() - 1) * this.store.remoteMovementSize() + 1 : 0,
  );
  readonly hastaMovil = computed(() =>
    Math.min(this.store.remoteMovementPage() * this.store.remoteMovementSize(), this.store.remoteMovementTotal()),
  );

  readonly cargadosMovil = computed(() => this.book.movementRows().length);
  readonly hayMasMovil = computed(
    () => this.store.remoteMovementCursor() !== null || this.cargadosMovil() < this.store.remoteMovementTotal(),
  );

  private temporizadorDeBusqueda: ReturnType<typeof setTimeout> | undefined;
  private claveDelListado = this.claveActual();

  constructor() {
    this.compromisos.solicitar();
    const arranque = inject(RemoteBootstrap);
    this.book.mantenerListadoAlDia();
    effect(() => {
      if (this.store.remoteState() !== 'ready' || !this.store.organization()) return;
      this.store.user();
      this.ejecucionDelPlan.objetivosVisibles();
      untracked(() => this.recargarPendientesDelPlan());
    });
    effect(() => {
      if (this.store.remoteState() !== 'ready' || !this.store.organization() || !this.can(P.patrimonio.ver)) return;
      untracked(() => void arranque.asegurar('investments'));
    });
    sincronizarConLaUrl('periodo', this.store.period, 'all', esPeriodoValido);
    sincronizarConLaUrl('cuenta', this.store.accountFilter, 'all', esCuentaValida);
    sincronizarConLaUrl('categoria', this.categoriaElegida, null);
    const esUuid = (v: string) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
    sincronizarConLaUrl('contraparte', this.contraparteElegida, null, esUuid);
    sincronizarConLaUrl('prestamo', this.prestamoElegido, null, esUuid);
    sincronizarConLaUrl('inversion', this.inversionElegida, null, (v) => v === 'cualquier' || esUuid(v));
    const pedido = this.route.snapshot.queryParamMap.get('movimiento');
    if (pedido && esUuid(pedido)) {
      if (this.dispositivo() === 'tableta') this.elegido.set(pedido);
      else this.store.inspect('movement', pedido);
    }
    const parametros = toSignal(this.route.queryParamMap);
    effect(() => {
      const mapa = parametros();
      if (!mapa || mapa.has('cuenta')) return;
      if (untracked(this.store.accountFilter) !== 'all') this.store.accountFilter.set('all');
    });
    effect(() => {
      const clave = this.claveActual();
      const tipo = this.tipoElegido();
      const categoria = this.categoriaElegida();
      const contraparte = this.contraparteElegida();
      const prestamo = this.prestamoElegido();
      const posiciones = this.posicionesFiltradas();
      untracked(() => {
        this.book.filtroDeVista.set({
          tipo,
          categoria,
          ...(contraparte ? { contraparte } : {}),
          ...(prestamo ? { prestamo } : {}),
          ...(posiciones.length ? { posiciones } : {}),
        });
        if (clave === this.claveDelListado) return;
        this.claveDelListado = clave;
        void this.book.loadMovementPage(1);
      });
    });
    effect(() => {
      if (this.orientacion() === 'vertical' && this.movimientoElegido()) {
        queueMicrotask(() =>
          this.raizDeLaVista()?.querySelector<HTMLElement>('[data-slot=panel-lateral]')?.focus({ preventScroll: true }),
        );
      }
    });
    effect(() => {
      const size = filasDeLaPagina(this.pantalla.tamano());
      if (untracked(this.store.remoteMovementSize) === size) return;
      untracked(() => this.book.changeMovementPageSize(size));
    });
    effect(() => {
      const periodo = this.store.period();
      untracked(() => {
        if (aPeriodoDeMovimientos(this.seleccion()) === periodo) return;
        this.seleccion.set(deMovimientos(periodo, this.store.hoy()));
      });
    });
    this.headerActions.exportMovements.set(() => this.exportMovements());
    this.headerActions.importMovements.set(() => this.abrirImportar());
    inject(DestroyRef).onDestroy(() => this.alDestruir());
  }

  private alDestruir(): void {
    clearTimeout(this.temporizadorDeBusqueda);
    this.headerActions.exportMovements.set(null);
    this.headerActions.importMovements.set(null);
    const habiaCuenta = this.store.accountFilter() !== 'all';
    const habiaFiltrosFijados = this.book.pinned().length > 0;
    const filtroDeVista = this.book.filtroDeVista();
    const habiaFiltroDeVista =
      filtroDeVista.tipo !== 'todos' ||
      filtroDeVista.categoria !== null ||
      !!filtroDeVista.contraparte ||
      !!filtroDeVista.prestamo ||
      !!filtroDeVista.posiciones?.length;
    if (habiaFiltroDeVista) this.book.filtroDeVista.set({ tipo: 'todos', categoria: null });
    if (habiaCuenta) this.store.accountFilter.set('all');
    if (habiaFiltrosFijados) this.book.pinned.set([]);
    if (habiaCuenta || habiaFiltrosFijados || habiaFiltroDeVista) void this.book.loadMovementPage(1);
  }

  private claveActual(): string {
    return JSON.stringify([
      this.store.period(),
      this.store.accountFilter(),
      this.tipoElegido(),
      this.categoriaElegida(),
      this.contraparteElegida(),
      this.prestamoElegido(),
      this.posicionesFiltradas(),
    ]);
  }

  pideEnfocarBusqueda(): boolean {
    return this.route.snapshot.queryParamMap.get('focus') === 'search';
  }
  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }
  hintDe(kpi: MovementsKpi): string {
    const totalesExactos = this.store.remoteMovementTotals() ?? this.totalesDelServidor();
    if (totalesExactos && (kpi === 'income' || kpi === 'expense')) return 'movements.kpi.selectionHint';
    if (kpi === 'records') return 'movements.kpi.selectionHint';
    return movementsKpiHintKey(kpi);
  }

  cifraDelResumen(valor: number): string {
    return cifraDelResumen(
      valor,
      (v) => this.store.money(v),
      (v) => compactMoney(v, this.store.preferences().locale),
    );
  }

  elegirSeleccion(seleccion: SeleccionDePeriodo): void {
    this.seleccion.set(seleccion);
    this.store.period.set(aPeriodoDeMovimientos(seleccion));
    this.loadMovementPage(1);
  }
  elegirPeriodo(periodo: string): void {
    this.store.period.set(periodo);
    this.seleccion.set(deMovimientos(periodo, this.store.hoy()));
    this.loadMovementPage(1);
  }
  elegirCategoria(categoria: string | null): void {
    this.categoriaElegida.set(categoria);
  }
  elegirCategoriaDeLista(valor: string): void {
    this.categoriaElegida.set(valor === 'all' ? null : valor);
  }
  elegirTipo(tipo: string): void {
    this.tipoElegido.set(tipo as TipoFiltrado);
  }
  elegirCuenta(cuenta: string): void {
    this.store.accountFilter.set(cuenta);
  }
  limpiarFiltros(): void {
    this.inversionElegida.set(null);
    this.categoriaElegida.set(null);
    this.contraparteElegida.set(null);
    this.prestamoElegido.set(null);
    this.tipoElegido.set('todos');
    this.store.accountFilter.set('all');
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

  iconoDe(categoria: string): string {
    return this.categoriasPorNombre().get(categoria)?.icon ?? 'tag';
  }
  categoriaConocida(categoria: string): boolean {
    return this.categoriasPorNombre().has(categoria);
  }
  productoDe(movimiento: Movement): string {
    return this.i18n.t(
      this.store.account(movimiento.accountId)?.type === 'credit'
        ? 'movements.column.product.credit'
        : 'movements.column.product.debit',
    );
  }
  monedaOriginalDe(movimiento: Movement): string {
    return (
      movimiento.originalCurrency ?? this.store.account(movimiento.accountId)?.currency ?? this.store.baseCurrency()
    );
  }
  cuentaDe(movimiento: Movement): string {
    return (
      movimiento.accountName ??
      this.store.data().accounts.find((cuenta) => cuenta.id === movimiento.accountId)?.name ??
      ''
    );
  }
  colorDe(categoria: string): string | null {
    return this.categoriasPorNombre().get(categoria)?.color ?? null;
  }
  tipoDe(movimiento: Movement): TipoDeImporte {
    return clasificar(movimiento).tono;
  }
  importeDe(movimiento: Movement): string {
    return this.store.money(Math.abs(movimiento.amount));
  }
  dinero(valor: number): string {
    return this.store.money(valor);
  }
  numero(valor: number): string {
    return this.store.number(valor);
  }
  hayFilasCargadas(): boolean {
    return this.book.movementRows().length > 0;
  }
  reintentarCarga(): void {
    this.book.reintentarCarga();
  }
  abrirFila(fila: Record<string, unknown>): void {
    this.book.inspectMovement(fila);
  }
  elegir(id: string | null): void {
    this.elegido.set(id);
    if (id && this.orientacion() === 'horizontal') {
      requestAnimationFrame(() =>
        this.raizDeLaVista()
          ?.querySelector<HTMLElement>('[data-slot=zona-detalle] [role=complementary]')
          ?.focus({ preventScroll: true }),
      );
    }
  }
  cerrarPanel(): void {
    const fila = this.raizDeLaVista()?.querySelector<HTMLElement>(
      '[data-slot=abrir-fila-movimiento-tableta][data-activa=true], [role=option][aria-selected=true]',
    );
    this.elegido.set(null);
    const devolverFoco = () =>
      (fila ?? this.raizDeLaVista()?.querySelector<HTMLElement>('[role=listbox]'))?.focus({ preventScroll: true });
    if (this.dispositivo() === 'tableta' && this.orientacion() === 'horizontal') {
      // La lista deja de ser inert al aplicar el cierre en la siguiente vista.
      requestAnimationFrame(() => {
        if (fila?.closest('[inert]')) requestAnimationFrame(devolverFoco);
        else devolverFoco();
      });
    } else {
      queueMicrotask(devolverFoco);
    }
  }
  fechaLarga(fecha: string): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
      new Date(`${fecha.slice(0, 10)}T00:00:00Z`),
    );
  }
  puedeReversar(movimiento: Movement): boolean {
    return puedeReversar(movimiento, this.store.account(movimiento.accountId)?.type, (permiso) => this.can(permiso));
  }
  editar(movimiento: Movement): void {
    this.store.open(movimiento.kind, movimiento.accountId, movimiento);
  }
  duplicar(movimiento: Movement): void {
    this.store.open(movimiento.kind, movimiento.accountId, { ...movimiento, id: '' });
  }
  async reversar(movimiento: Movement): Promise<void> {
    try {
      const pagina = this.store.remoteMovementPage();
      await this.comandos.reversar(movimiento);
      this.cerrarPanel();
      this.store.toast.set(this.i18n.t('workspace.messages.movementReversed'));
      await this.book.loadMovementPage(pagina);
    } catch (error) {
      this.store.toast.set(
        error instanceof Error ? error.message : this.i18n.t('workspace.messages.movementReverseFailed'),
      );
    }
  }
  abrirMovimiento(id: string): void {
    this.book.inspectMovement({ id });
  }
  fijarFiltrosDeLaTabla(filtros: readonly TableFilter[]): void {
    this.book.pinned.set(filtros);
    this.loadMovementPage(1);
  }
  loadMovementPage(page: number): void {
    if (page === 1) this.claveDelListado = this.claveActual();
    void this.book.loadMovementPage(page);
  }
  async actualizarPagina(): Promise<void> {
    await this.book.loadMovementPage(this.pagina());
  }

  cargarMasMovil(): void {
    if (this.book.movementsLoading() || !this.hayMasMovil()) return;
    void this.book.cargarMasMovimientos();
  }
  changeMovementPageSize(size: number): void {
    this.book.changeMovementPageSize(size);
  }
  private exportando = false;
  async exportMovements(): Promise<void> {
    if (this.exportando || !this.can(P.movimientos.exportar)) return;
    this.exportando = true;
    const categoria = this.categoriaElegida();
    const tipo = this.tipoElegido();
    const texto = this.busqueda();
    try {
      const resultados = await this.book.obtenerFilasParaExportar();
      const filas = filtrarPorTexto(filtrarPorTipo(filtrarPorCategoria(resultados, categoria), tipo), texto);
      downloadCsv(
        `finanzas-movimientos-${todayIso()}.csv`,
        toCsv(
          filas,
          this.book.movementColumns().map((columna) => ({
            header: columna.label,
            value: (fila: Record<string, unknown>) => {
              const valor = fila[columna.key];
              return ['description', 'category', 'account', 'counterparty', 'responsibility'].includes(columna.key) &&
                typeof valor === 'string' &&
                valor !== '-'
                ? textoSeguroParaCsv(valor)
                : valor;
            },
          })),
        ),
      );
      this.store.toast.set(this.i18n.t('movements.exportToast', { count: filas.length }));
    } catch {
      this.store.toast.set(this.i18n.t('movements.exportIncomplete'));
    } finally {
      this.exportando = false;
    }
  }
  puedeImportar(): boolean {
    return (
      this.can(P.movimientos.crear) &&
      this.features.enabled('import') &&
      this.can(P.importacion.ver) &&
      this.can(P.importacion.archivos) &&
      this.can(P.importacion.previsualizar)
    );
  }
  abrirImportar(): void {
    if (!this.puedeImportar()) return;
    this.importarAbierto.set(true);
  }
  accionDeCabecera(): AccionDeCabecera | null {
    const t = (clave: string) => this.i18n.t(clave);
    const candidatas: (OpcionDeCabecera | false)[] = [
      this.puedeImportar() && {
        icono: 'upload',
        etiqueta: t('workspace.actions.importCsv'),
        ejecutar: () => this.abrirImportar(),
      },
      this.can(P.movimientos.exportar) && {
        icono: 'download',
        etiqueta: t('workspace.actions.exportCsv'),
        ejecutar: () => this.exportMovements(),
      },
      this.can(P.cuentas.categorias.crear) && {
        icono: 'plus',
        etiqueta: t('workspace.actions.newCategory'),
        ejecutar: () => this.store.form.set({ kind: 'category' }),
      },
    ];
    const opciones = candidatas.filter((opcion): opcion is OpcionDeCabecera => !!opcion);
    return opciones.length
      ? { icono: 'more', etiqueta: t('movements.menu.label'), ejecutar: () => undefined, opciones }
      : null;
  }
  raizDeLaVista(): HTMLElement | null {
    return this.raiz?.nativeElement ?? null;
  }
}
