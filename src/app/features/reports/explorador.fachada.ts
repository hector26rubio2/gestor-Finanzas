import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES, type Movement } from '@core/state';
import { P } from '@core/modelo';
import { downloadCsv, toCsv } from '@core/utils';
import { DashboardLayoutService, VistaDeReporte } from '@shared/tablero/dashboard-layout.service';
import {
  crearEntorno,
  granularidadParaRango,
  VistaEditable,
  OpcionesDeGraficas,
  construirVisual,
  adaptarVisualAMovil,
  adaptarVisualATableta,
  vistaInicialEnMovil,
} from '@shared/graficas';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { ChartComponent, ChartThemeService } from '@ui/chart';
import { Pantalla } from '@ui/pantalla';
import { type IconName } from '@ui/icon';
import { UiOption } from '@ui/select';
import { tablaDeVista } from './dominio/tabla-de-vista';
import { compactMoney } from '@shared/utils';
import { type PlantillaDeVista } from '@shared/vistas-guardadas';
import { filtrarMovimientos } from './dominio/filtros';
import { normalizarReporte } from './dominio/normalizar-reporte';
import { PRESETS_DE_PERIODO, PresetDePeriodo, moverAncla, rangoDePreset } from './dominio/periodos';
import { type AccionDeTarjeta, accionesDeTarjeta } from './dominio/acciones-de-tarjeta';
import { type FiltroDelExplorador, chipsDeFiltros } from './dominio/chips-de-filtros';
import { PLANTILLAS, VISTAS_INICIALES } from './dominio/vistas-iniciales';
import {
  filtrarTextoDelExplorador,
  textoSeguroParaCsv,
  vincularPuntosDeLaGrafica,
} from './dominio/detalle-del-explorador';

@Injectable()
export class ExploradorFachada {
  readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  private readonly permisos = inject(CAPABILITIES);
  private readonly layout = inject(DashboardLayoutService);
  private readonly opciones = inject(OpcionesDeGraficas);
  private readonly pantalla = inject(Pantalla);
  readonly graficas = signal<readonly ChartComponent[]>([]);
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly escritorio = computed(() => this.pantalla.dispositivo() === 'escritorio');
  readonly estructuraDeEscritorio = signal(false);
  readonly ultra = computed(
    () => this.estructuraDeEscritorio() || this.escritorio() || this.pantalla.dispositivo() === 'ultra',
  );
  readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  readonly enCompacto = computed(() => this.movil() || this.tableta());
  readonly filtroAbierto = signal<FiltroDelExplorador | null>(null);
  private readonly vistasEnTabla = signal<Readonly<Record<string, boolean>>>({});

  readonly preset = signal<PresetDePeriodo>('last6');
  readonly ancla = signal(this.store.hoy());
  readonly desde = signal(this.store.hoy().slice(0, 8) + '01');
  readonly hasta = signal(this.store.hoy());
  readonly cuenta = signal('all');
  readonly categoria = signal('all');
  readonly flujo = signal<'all' | 'in' | 'out'>('all');
  readonly busqueda = signal('');
  readonly editando = signal<VistaEditable | null | undefined>(undefined);

  readonly rango = computed(() =>
    this.preset() === 'custom'
      ? {
          start: this.desde() <= this.hasta() ? this.desde() : this.hasta(),
          end: this.desde() <= this.hasta() ? this.hasta() : this.desde(),
        }
      : rangoDePreset(this.preset(), this.ancla()),
  );
  private readonly delPeriodo = crearMovimientosDelPeriodo(this.rango);
  readonly cargando = this.delPeriodo.cargando;
  readonly completos = this.delPeriodo.completos;
  readonly errorDeCarga = this.delPeriodo.error;
  readonly reintentar = this.delPeriodo.reintentar;
  readonly parcial = computed(
    () => this.store.remoteState() === 'ready' && !this.cargando() && !this.errorDeCarga() && !this.completos(),
  );

  readonly movimientos = computed(() => {
    const filtrados = filtrarMovimientos(this.delPeriodo.movimientos(), {
      cuenta: this.cuenta(),
      categoria: this.categoria(),
      flujo: this.flujo(),
    });
    return this.ultra()
      ? filtrarTextoDelExplorador(filtrados, this.busqueda(), (m) => this.nombreDeCuenta(m))
      : filtrados;
  });
  readonly granularidad = computed(() => granularidadParaRango(this.rango().start, this.rango().end));

  readonly vistasDelReporte = signal<readonly VistaDeReporte[] | null>(null);
  private readonly listaBase = computed(() => this.vistasDelReporte() ?? this.layout.reportViews() ?? VISTAS_INICIALES);

  readonly plantillas = computed<readonly PlantillaDeVista[]>(() =>
    PLANTILLAS.map((plantilla) => ({
      id: plantilla.id,
      nombre: this.i18n.t(`reports.saved.template.${plantilla.id}`),
      json: JSON.stringify({
        version: 1,
        preset: plantilla.preset,
        cuenta: 'all',
        categoria: 'all',
        flujo: 'all',
        vistas: plantilla.vistas ?? VISTAS_INICIALES,
      }),
    })),
  );

  readonly estado = computed(() =>
    JSON.stringify({
      version: 1,
      preset: this.preset(),
      ancla: this.ancla(),
      busqueda: this.busqueda().trim(),
      desde: this.preset() === 'custom' ? this.desde() : undefined,
      hasta: this.preset() === 'custom' ? this.hasta() : undefined,
      cuenta: this.cuenta(),
      categoria: this.categoria(),
      flujo: this.flujo(),
      vistas: this.listaBase(),
    }),
  );

  cargarReporte(json: string | null): void {
    this.busqueda.set('');
    this.ancla.set(this.store.hoy());
    const { reporte, reconocido } = normalizarReporte(json, this.store.hoy());
    if (!reconocido) this.store.toast.set(this.i18n.t('reports.saved.unrecognized'));
    if (!reporte) {
      this.vistasDelReporte.set(null);
      this.preset.set('last6');
      this.cuenta.set('all');
      this.categoria.set('all');
      this.flujo.set('all');
      return;
    }
    this.preset.set(reporte.preset);
    this.ancla.set(reporte.ancla);
    this.busqueda.set(reporte.busqueda);
    this.desde.set(reporte.desde);
    this.hasta.set(reporte.hasta);
    this.cuenta.set(reporte.cuenta);
    this.categoria.set(reporte.categoria);
    this.flujo.set(reporte.flujo);
    this.vistasDelReporte.set(reporte.vistas.length ? reporte.vistas : VISTAS_INICIALES);
  }

  private guardarLista(lista: readonly VistaDeReporte[]): void {
    if (this.vistasDelReporte() !== null) this.vistasDelReporte.set(lista);
    else this.layout.saveReportViews(lista);
  }

  readonly vistas = computed<readonly VistaDeReporte[]>(() =>
    this.listaBase()
      .filter((vista) => this.opciones.permite(vista.config.tipo))
      .map((vista) => ({
        ...vista,
        title: vista.title || this.opciones.etiquetaDeTipo(vista.config.tipo),
      })),
  );

  private readonly pedidosDeVistas = computed(() => {
    const palette = this.tema.palette();
    const movs = this.movimientos();
    return new Map(
      this.vistas().map(
        (vista) =>
          [
            vista.id,
            {
              config: vista.config,
              movs,
              entorno: crearEntorno(
                this.store,
                this.i18n,
                palette,
                vista.config.granularity ?? this.granularidad(),
                vista.title,
                { desde: this.rango().start, hasta: this.rango().end },
              ),
            },
          ] as const,
      ),
    );
  });

  private readonly graficasConDetalle = computed(
    () =>
      new Map(
        [...this.pedidosDeVistas()].map(([id, pedido]) => {
          const opcion = construirVisual(pedido);
          const caja = opcion.toolbox as { feature?: Record<string, unknown> } | undefined;
          if (caja && !Array.isArray(caja) && caja.feature?.saveAsImage) {
            opcion.toolbox = { ...caja, feature: { ...caja.feature, saveAsImage: { show: false } } };
          }
          return [
            id,
            this.ultra() || this.movil() ? vincularPuntosDeLaGrafica(pedido, opcion) : { opcion, puntos: null },
          ] as const;
        }),
      ),
  );

  readonly opcionesDeVistas = computed(
    () => new Map([...this.graficasConDetalle()].map(([id, grafica]) => [id, grafica.opcion])),
  );

  readonly claveDeFiltros = computed(() =>
    JSON.stringify([
      this.rango(),
      this.cuenta(),
      this.categoria(),
      this.flujo(),
      this.ultra() ? this.busqueda().trim() : '',
    ]),
  );
  readonly seleccion = linkedSignal({
    source: this.claveDeFiltros,
    computation: (): { vista: string; id: string } | null => null,
  });

  readonly puntoSeleccionado = computed(() => {
    const seleccion = this.seleccion();
    if (!seleccion) return null;
    return this.graficasConDetalle().get(seleccion.vista)?.puntos?.get(seleccion.id) ?? null;
  });

  opcionesDePuntos(vista: string): readonly UiOption[] {
    const puntos = this.graficasConDetalle().get(vista)?.puntos;
    return puntos ? [...puntos].map(([value, p]) => ({ value, label: p.etiqueta })) : [];
  }

  seleccionarPunto(vista: string, id: string): void {
    if (!this.graficasConDetalle().get(vista)?.puntos?.has(id)) return;
    this.seleccion.set({ vista, id });
  }

  nombreDeCuenta(m: Movement): string {
    return m.accountName || this.store.data().accounts.find((a) => a.id === m.accountId)?.name || m.accountId;
  }

  readonly puedeAgregarGrafica = computed(
    () => this.permisos.allows(P.reportes.propios.crear) && this.opciones.tipos().length > 0,
  );
  readonly puedeCrearInforme = computed(
    () => this.permisos.allows(P.reportes.ver) && this.permisos.allows(P.reportes.informes.crear),
  );
  permiteGrafica(tipo: string): boolean {
    return this.opciones.permite(tipo);
  }
  readonly puedeExportarDetalle = computed(() => this.permisos.allows(P.reportes.exportar));

  exportarDetalle(filas: readonly Movement[]): void {
    if (!this.puedeExportarDetalle() || !this.completos() || this.cargando() || this.errorDeCarga() || !filas.length)
      return;
    const t = (clave: string) => this.i18n.t(clave);
    const rango = this.rango();
    downloadCsv(
      `reportes-detalle-${rango.start}-${rango.end}.csv`,
      toCsv(filas, [
        { header: t('dashboard.dimension.date'), value: (m) => m.date },
        { header: t('movements.column.description'), value: (m) => textoSeguroParaCsv(m.description) },
        { header: t('dashboard.dimension.account'), value: (m) => textoSeguroParaCsv(this.nombreDeCuenta(m)) },
        { header: t('dashboard.dimension.category'), value: (m) => textoSeguroParaCsv(m.category) },
        { header: t('movements.column.amount'), value: (m) => m.amount },
        { header: t('form.field.currency'), value: () => this.store.baseCurrency() },
      ]),
    );
  }

  readonly presets = computed<readonly UiOption[]>(() =>
    PRESETS_DE_PERIODO.map((p) => ({ value: p, label: this.i18n.t(`reports.explorer.preset.${p}`) })),
  );
  readonly cuentas = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('reports.explorer.allAccounts') },
    ...this.store.data().accounts.map((a) => ({ value: a.id, label: a.name })),
  ]);
  readonly categorias = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('reports.explorer.allCategories') },
    ...[
      ...new Set(
        this.delPeriodo
          .movimientos()
          .map((m) => m.category)
          .filter(Boolean),
      ),
    ]
      .sort()
      .map((c) => ({ value: c, label: c })),
  ]);
  readonly flujos = computed<readonly UiOption[]>(() => [
    { value: 'all', label: this.i18n.t('reports.explorer.flow.all') },
    { value: 'out', label: this.i18n.t('charts.flow.out') },
    { value: 'in', label: this.i18n.t('charts.flow.in') },
  ]);
  readonly etiquetaDelRango = computed(() => {
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const { start, end } = this.rango();
    return `${formato.format(new Date(`${start}T12:00:00Z`))} – ${formato.format(new Date(`${end}T12:00:00Z`))}`;
  });

  readonly chips = computed(() =>
    chipsDeFiltros({
      preset: this.preset(),
      presets: this.presets(),
      etiquetaDelRango: this.etiquetaDelRango(),
      cuenta: this.cuenta(),
      cuentas: this.cuentas(),
      categoria: this.categoria(),
      categorias: this.categorias(),
      flujo: this.flujo(),
      flujos: this.flujos(),
    }),
  );

  private readonly claveDeNombreDeFiltro: Record<FiltroDelExplorador, string> = {
    periodo: 'reports.explorer.period',
    cuenta: 'dashboard.dimension.account',
    categoria: 'dashboard.dimension.category',
    flujo: 'dashboard.dimension.flow',
  };

  nombreDeFiltro(filtro: FiltroDelExplorador): string {
    return this.i18n.t(this.claveDeNombreDeFiltro[filtro]);
  }

  readonly opcionesDelFiltro = computed<readonly UiOption[]>(() => {
    switch (this.filtroAbierto()) {
      case 'periodo':
        return this.presets();
      case 'cuenta':
        return this.cuentas();
      case 'categoria':
        return this.categorias();
      case 'flujo':
        return this.flujos();
      default:
        return [];
    }
  });

  valorDelFiltro(filtro: FiltroDelExplorador): string {
    return { periodo: this.preset(), cuenta: this.cuenta(), categoria: this.categoria(), flujo: this.flujo() }[filtro];
  }

  elegirOpcionDelFiltro(valor: string): void {
    switch (this.filtroAbierto()) {
      case 'periodo':
        this.preset.set(valor as PresetDePeriodo);
        return;
      case 'cuenta':
        this.cuenta.set(valor);
        break;
      case 'categoria':
        this.categoria.set(valor);
        break;
      case 'flujo':
        this.flujo.set(valor as 'all' | 'in' | 'out');
        break;
    }
    this.filtroAbierto.set(null);
  }

  cerrarFiltro(abierta: boolean): void {
    if (!abierta) this.filtroAbierto.set(null);
  }

  dinero(valor: number): string {
    return this.store.money(valor);
  }

  private compacto(valor: number): string {
    return compactMoney(valor, this.store.preferences().locale);
  }

  opcionDeVista(vista: VistaDeReporte) {
    const opcion = this.opcionesDeVistas().get(vista.id)!;
    if (this.tableta())
      return adaptarVisualATableta(opcion, vista.config.tipo, { compactar: (valor) => this.compacto(valor) });
    if (!this.movil()) return opcion;
    const tipo = vista.config.tipo;
    return adaptarVisualAMovil(opcion, tipo, {
      compactar: (valor) => this.compacto(valor),
      formato: (valor) => this.store.money(valor),
      locale: this.store.preferences().locale,
      concepto: this.i18n.t(
        `dashboard.dimension.${tipo === 'matrix' ? (vista.config.dimension ?? 'weekday') : 'date'}`,
      ),
    });
  }

  hayTabla(vista: VistaDeReporte): boolean {
    return !!this.opcionDeVista(vista).tablaAlternativa;
  }

  enTabla(vista: VistaDeReporte): boolean {
    if (!this.movil() || !this.hayTabla(vista)) return false;
    return this.vistasEnTabla()[vista.id] ?? vistaInicialEnMovil(vista.config.tipo, true) === 'tabla';
  }

  forzarTabla(vista: VistaDeReporte): boolean | null {
    return this.movil() && this.hayTabla(vista) ? this.enTabla(vista) : null;
  }

  altoMovil(vista: VistaDeReporte): number {
    return vista.config.tipo === 'sunburst' || vista.config.tipo === 'pie' ? 320 : 260;
  }

  altoEnTableta(vista: VistaDeReporte): number {
    return vista.config.tipo === 'sunburst' || vista.config.tipo === 'pie' || vista.wide ? 300 : 260;
  }

  acciones(vista: VistaDeReporte, primera: boolean, ultima: boolean) {
    return accionesDeTarjeta({
      primera,
      ultima,
      hayTabla: this.hayTabla(vista),
      enTabla: this.enTabla(vista),
    }).filter(
      ({ accion }) =>
        (accion !== 'descargar' || this.puedeExportarDetalle()) &&
        (accion !== 'duplicar' || this.puedeAgregarGrafica()),
    );
  }

  iconoDeAccion(accion: AccionDeTarjeta): IconName {
    const iconos: Record<AccionDeTarjeta, IconName> = {
      subir: 'chevronUp',
      bajar: 'chevronDown',
      ancho: 'columns',
      duplicar: 'copy',
      editar: 'edit',
      tipo: 'layers',
      tabla: 'list',
      grafica: 'reports',
      descargar: 'download',
      quitar: 'trash',
    };
    return iconos[accion];
  }

  etiquetaDeAccion(accion: AccionDeTarjeta): string {
    const claves: Record<AccionDeTarjeta, string> = {
      subir: 'dashboard.widgetActions.moveUp',
      bajar: 'dashboard.widgetActions.moveDown',
      ancho: 'reports.explorer.toggleWidth',
      duplicar: 'reports.explorer.duplicate',
      editar: 'reports.explorer.editView',
      tipo: 'reports.explorer.chartType',
      tabla: 'chart.table.show',
      grafica: 'chart.table.hide',
      descargar: 'chart.menu.download',
      quitar: 'reports.explorer.remove',
    };
    return this.i18n.t(claves[accion]);
  }

  ejecutarAccion(accion: AccionDeTarjeta, vista: VistaDeReporte): void {
    switch (accion) {
      case 'subir':
        return this.moverVista(vista.id, -1);
      case 'bajar':
        return this.moverVista(vista.id, 1);
      case 'ancho':
        return this.alternarAncho(vista);
      case 'duplicar':
        return this.duplicarVista(vista);
      case 'editar':
      case 'tipo':
        return this.editando.set(vista);
      case 'tabla':
      case 'grafica':
        return this.vistasEnTabla.update((actual) => ({ ...actual, [vista.id]: accion === 'tabla' }));
      case 'descargar':
        if (!this.puedeExportarDetalle() || !this.opciones.permite(vista.config.tipo)) return;
        return this.graficas()
          .find((grafica) => grafica.claveDeVista() === vista.id)
          ?.descargar(vista.title);
      case 'quitar':
        return this.quitarVista(vista.id);
    }
  }

  moverAncla(direccion: -1 | 1): void {
    this.ancla.set(moverAncla(this.ancla(), this.preset(), direccion));
  }

  guardarVista(vista: VistaEditable): void {
    if (!this.opciones.permite(vista.config.tipo)) return;
    const actuales = this.listaBase();
    const existe = actuales.some((v) => v.id === vista.id);
    if (!existe && !this.puedeAgregarGrafica()) return;
    this.guardarLista(existe ? actuales.map((v) => (v.id === vista.id ? vista : v)) : [...actuales, vista]);
    this.editando.set(undefined);
  }

  quitarVista(id: string): void {
    this.guardarLista(this.listaBase().filter((v) => v.id !== id));
  }

  duplicarVista(vista: VistaDeReporte): void {
    if (!this.puedeAgregarGrafica() || !this.opciones.permite(vista.config.tipo)) return;
    this.guardarLista([...this.listaBase(), { ...vista, id: `vista-${Date.now()}`, title: `${vista.title} (2)` }]);
  }

  moverVista(id: string, direccion: -1 | 1): void {
    const lista = [...this.listaBase()];
    const i = lista.findIndex((v) => v.id === id);
    const destino = i + direccion;
    if (i < 0 || destino < 0 || destino >= lista.length) return;
    [lista[i], lista[destino]] = [lista[destino], lista[i]];
    this.guardarLista(lista);
  }

  alternarAncho(vista: VistaDeReporte): void {
    this.guardarVista({ ...vista, wide: !vista.wide });
  }

  restaurar(): void {
    this.guardarLista(VISTAS_INICIALES);
  }

  private readonly tablas = computed(
    () =>
      new Map(
        this.vistas().map((vista) => [
          vista.id,
          tablaDeVista(this.opcionDeVista(vista) as Record<string, unknown>, (valor) => this.dinero(valor)),
        ]),
      ),
  );

  tablaDe(id: string) {
    return this.tablas().get(id) ?? null;
  }
}
