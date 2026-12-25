import { relacionarVistaPrevia } from './tabla-del-lote';
import { NgTemplateOutlet } from '@angular/common';
import { desgloseDelLote, subtotales } from './conciliacion';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { UiSelectComponent } from '@ui/select';
import { IconComponent } from '@ui/icon';
import { HlmAutocompleteImports } from '@spartan-ng/helm/autocomplete';
import {
  Component,
  inject,
  signal,
  computed,
  effect,
  viewChild,
  ElementRef,
  afterNextRender,
  Injector,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Pantalla } from '@ui/pantalla';
import { MapaDeCargaComponent, estilosDelMapa } from './mapa-de-carga';
import { ConfirmDialogComponent } from '@ui/confirm-dialog/confirm-dialog';
import { AppStore } from '@core/state/store';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { Campo, Fila, Modo, Lote, leer, valor } from './borrador';
import { CargaAcceso } from './carga.acceso';
import { CargaFachada, ReciboDeCarga } from './carga.fachada';
import { opcionesDeReferencias, referenciasDeDestino, registrosExistentes } from './dominio/registros-existentes';
import { I18nService } from '@core/i18n';
import { PieDelBorrador } from './vistas/amplia/pie-del-borrador/pie-del-borrador';
import { contenidoDeLoteVacio, contenidoDePlantilla, contenidoDePlantillaCartera } from './dominio/plantillas-de-carga';
import { descargarArchivo } from './descargar-archivo';
import { EntregaDeExtracto } from './entrega-de-extracto';

@Component({
  selector: 'fin-carga',
  providers: [CargaAcceso, CargaFachada],
  host: {
    'data-page': 'import',
    '[attr.data-dispositivo]': 'pantalla.dispositivo()',
    '[attr.data-distribucion-amplia]': 'distribucionAmplia() ? "" : null',
  },
  imports: [
    NgTemplateOutlet,
    FormsModule,
    ConfirmDialogComponent,
    HlmAutocompleteImports,
    HlmButton,
    HlmInput,
    HlmTextarea,
    HlmTooltip,
    UiSelectComponent,
    IconComponent,
    MapaDeCargaComponent,
    PieDelBorrador,
  ],
  templateUrl: './carga.html',
  styleUrls: ['./carga.css', './carga-ultra.css', './carga-detalle.css', './carga-tableta.css'],
})
export class CargaComponent {
  protected readonly formularioManual = viewChild<NgForm>('form');
  private readonly panelDetalle = viewChild<ElementRef<HTMLElement>>('panelDetalle');
  private readonly encabezadoPrevia = viewChild<ElementRef<HTMLElement>>('encabezadoPrevia');
  private readonly inyector = inject(Injector);

  protected enfocarSeccionMovil(seccion?: HTMLElement): void {
    seccion?.focus({ preventScroll: true });
    seccion?.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }
  protected readonly pantalla = inject(Pantalla);
  protected readonly distribucionAmplia = computed(() => {
    const dispositivo = this.pantalla.dispositivo();
    return dispositivo === 'ultra' || dispositivo === 'escritorio' || dispositivo === 'tableta';
  });
  protected readonly pasoMovil = signal<'preparar' | 'resumen' | 'previa'>('preparar');
  protected readonly pasoVisible = computed(() =>
    this.pasoMovil() === 'previa' && !this.plan() ? 'resumen' : this.pasoMovil(),
  );
  protected irPasoMovil(paso: 'preparar' | 'resumen' | 'previa'): void {
    if (paso === 'previa' && !this.plan()) return;
    this.pasoMovil.set(paso);
  }
  protected readonly esTableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  protected readonly tablaConRelaciones = this.distribucionAmplia;
  protected readonly resumenTabletaAbierto = signal(false);
  protected readonly previaVerticalPlegada = signal(false);
  protected readonly tabletaVertical = computed(() => this.esTableta() && !this.tabletaHorizontal());
  protected readonly tabletaHorizontal = computed(
    () => this.esTableta() && this.pantalla.orientacion?.() === 'horizontal',
  );
  protected focoResumen(evento: Event): void {
    if (!this.tabletaHorizontal()) return;
    evento.stopPropagation();
    const origen = evento.currentTarget as HTMLElement;
    origen.closest('aside')?.querySelector<HTMLButtonElement>('[data-slot="abrir-resumen-tableta"]')?.focus();
  }
  protected modoEnPanel(): boolean {
    return this.tabletaHorizontal() && !!this.modo && this.pestanaTableta() === 'edicion';
  }
  protected cambiarModo(modo: Modo): void {
    this.resumenTabletaAbierto.set(false);
    this.modo = modo;
    this.pestanaTableta.set('edicion');
    if (!this.distribucionAmplia()) this.pasoMovil.set('preparar');
  }
  protected readonly focoTipoMapa = signal('');
  protected readonly leyendaMapa = computed(() => {
    const cuenta = new Map<string, number>();
    const referencias = this.referenciasVisibles();
    for (const nodo of this.grafoVisible().nodos) {
      if (!referencias.has(nodo.ref)) continue;
      const tipo = nodo.tipo && estilosDelMapa[nodo.tipo] ? nodo.tipo : 'otro';
      cuenta.set(tipo, (cuenta.get(tipo) ?? 0) + 1);
    }
    return [...cuenta].map(([clave, cantidad]) => {
      const [etiqueta, color] = estilosDelMapa[clave];
      return { clave, cantidad, etiqueta, color };
    });
  });
  protected readonly i18n = inject(I18nService);
  protected readonly tx = (clave: string, params?: Record<string, string | number>) =>
    this.i18n.t('carga.ui.' + clave, params);
  private readonly store = inject(AppStore);
  private readonly boot = inject(RemoteBootstrap);
  private readonly permisos = inject(CargaAcceso);
  private readonly fachada = inject(CargaFachada);
  private readonly entrega = inject(EntregaDeExtracto);
  readonly acceso = this.permisos.acceso;
  readonly preview = this.permisos.preview;
  protected readonly estadosDeFiltro = computed(() =>
    ['', 'nuevo', 'enlaza', 'duplicado', 'error', 'sinPermiso'].map((value) => ({
      value,
      label: this.i18n.t('carga.filtro.estado.' + (value || 'todos')),
    })),
  );
  protected readonly opcionesDeTipo = computed(() =>
    this.tipos().map((value) => ({ value, label: this.nombre(value) })),
  );
  protected readonly opcionesDeFiltroTipo = computed(() => [
    { value: '', label: this.i18n.t('carga.filtro.todosLosTipos') },
    ...this.tiposDelPlan().map((value) => ({ value, label: this.nombre(value) })),
  ]);
  protected readonly opcionesDeFiltroMoneda = computed(() => [
    { value: '', label: this.i18n.t('carga.filtro.todasLasMonedas') },
    ...this.monedasDelPlan().map((value) => ({ value, label: value })),
  ]);
  protected readonly opcionesDeFiltroPersona = computed(() => [
    { value: '', label: this.i18n.t('carga.filtro.todasLasPersonas') },
    ...this.personasDelPlan().map((n) => ({ value: n.ref, label: n.etiqueta })),
  ]);
  protected opcionesDelCampo(campo: Campo) {
    return [
      { value: '', label: this.i18n.t('carga.filtro.elegir') },
      ...(campo.enum ?? ['true', 'false']).map((value) => ({
        value: String(value),
        label:
          value === 'true'
            ? this.i18n.t('carga.filtro.si')
            : value === 'false'
              ? this.i18n.t('carga.filtro.no')
              : this.etiquetaEnum(String(value)),
      })),
    ];
  }

  readonly disponibles = this.permisos.disponibles;
  modo: Modo | undefined = this.disponibles()[0]?.id;
  protected readonly pestanaTableta = signal<'previa' | 'edicion'>('edicion');
  readonly esquema = this.fachada.esquema;
  readonly tipos = this.fachada.tipos;
  tipo = 'people';
  campos = (): Record<string, Campo> => {
    const esquema = this.esquema()[this.tipo]?.items?.properties ?? {};
    const campos =
      this.tipo === 'movements' && this.modo === 'manual' && this.fila['kind'] !== 'CardBalanceTransfer'
        ? Object.fromEntries(
            Object.entries(esquema).filter(
              ([k]) => !['balanceTransferCutoff', 'sourceOutstanding', 'sourcePrincipal', 'sourceInterest'].includes(k),
            ),
          )
        : esquema;
    return this.tipo === 'movements' &&
      this.modo === 'manual' &&
      this.fila['kind'] === 'LoanRepayment' &&
      this.fila['obligationRef']?.startsWith('vinculo:')
      ? { ...campos, capitalPagado: { type: 'string' }, interesesPagados: { type: 'string' } }
      : campos;
  };
  protected carteraAdmitida(): boolean {
    return this.esquema()['movements']?.items?.properties?.['kind']?.enum?.includes('CardBalanceTransfer') ?? false;
  }

  protected esCargoCartera(): boolean {
    return this.tipo === 'movements' && this.fila['kind'] === 'CardBalanceTransfer';
  }

  protected campoRequerido(k: string): boolean {
    return (
      (this.esquema()[this.tipo]?.items?.required?.includes(k) ?? false) ||
      (this.esCargoCartera() &&
        [
          'operationRef',
          'cardRef',
          'purchaseApr',
          'installments',
          'cardBucket',
          'balanceTransferCutoff',
          'sourceOutstanding',
        ].includes(k))
    );
  }

  protected etiquetaEnum(value: string): string {
    return value === 'CardBalanceTransfer' ? this.etiqueta('carga.clase.', value) : String(value);
  }

  protected plantillaCartera(formato: 'csv' | 'json', origen: 'tarjeta' | 'deuda' = 'tarjeta'): void {
    if (!this.carteraAdmitida()) return;
    descargarArchivo(
      'compra-cartera-' + origen + '.' + formato,
      [contenidoDePlantillaCartera(formato, origen)],
      formato === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
    );
  }

  keys = Object.keys;
  entries = Object.entries;
  nombre = (k: string) => this.etiqueta('carga.campo.', k);
  protected mensajeDeError(error: { code?: string; mensaje: string }): string {
    if (!error.code) return error.mensaje;
    const clave = 'carga.problema.' + error.code;
    const mensaje = this.i18n.t(clave);
    return mensaje === clave ? error.mensaje : mensaje;
  }

  protected rutaLegible(ruta: string): string {
    if (ruta === '$') return this.i18n.t('carga.ui.modo.archivo');
    const partes = ruta.match(/[A-Za-z_][\w-]*|\[\d+\]/g);
    return (
      partes
        ?.map((parte) => (parte.startsWith('[') ? '#' + (Number(parte.slice(1, -1)) + 1) : this.nombre(parte)))
        .join(' / ') ?? ruta
    );
  }
  protected fechaLegible(iso: string | null | undefined): string {
    if (!iso) return '';
    const fechaSinHora = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    const fecha = new Date(fechaSinHora ? iso + 'T00:00:00Z' : iso);
    return Number.isNaN(fecha.getTime())
      ? iso
      : new Intl.DateTimeFormat(this.store.preferences?.()?.locale ?? 'es-CO', {
          dateStyle: 'medium',
          ...(fechaSinHora ? { timeZone: 'UTC' } : {}),
        }).format(fecha);
  }

  private etiqueta(prefijo: string, valor: string): string {
    const clave = prefijo + valor;
    const texto = this.i18n.t(clave);
    return texto === clave ? valor : texto;
  }
  texto = '';
  fila: Record<string, string> = {};
  readonly lotes = this.fachada.lotes;
  readonly doc = this.fachada.doc;
  readonly plan = this.fachada.plan;
  protected readonly relacionesDeVista = computed(() => relacionarVistaPrevia(this.doc(), this.plan()));
  protected readonly grafoVisible = computed(() => this.relacionesDeVista().grafo ?? { nodos: [], enlaces: [] });
  protected readonly registroElegido = computed(() => this.relacionesDeVista().porRef.get(this.seleccionado()));
  protected readonly prestamoElegido = computed(() => this.relacionesDeVista().prestamos.get(this.seleccionado()));
  protected readonly inversionElegida = computed(() => this.relacionesDeVista().inversiones.get(this.seleccionado()));
  protected readonly tablaDelLote = computed(() =>
    this.registros()
      .map((r) => this.relacionesDeVista().porRef.get(r.ref)!)
      .filter(Boolean)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
      .slice(100 * this.pagina(), 100 * (this.pagina() + 1)),
  );
  protected estadoDeVista(estado: string) {
    return this.estadosDeFiltro().find((e) => e.value === estado)?.label ?? estado;
  }
  readonly descuadres = this.fachada.descuadres;
  readonly planConfirmable = this.fachada.planConfirmable;
  vista = signal<'Mapa' | 'Tabla' | 'Gráfica'>(
    globalThis.matchMedia?.('(max-width: 599px)').matches ? 'Tabla' : 'Mapa',
  );
  // Un mapa completo no es navegable para un lote de miles de registros.
  protected readonly mapaDemasiadoGrande = computed(() => {
    const plan = this.plan();
    return (
      !!plan && (plan.registros.length > 1000 || plan.grafo.nodos.length > 1000 || plan.grafo.enlaces.length > 2000)
    );
  });
  protected readonly vistaActual = computed(() =>
    this.vista() === 'Mapa' && this.mapaDemasiadoGrande() ? 'Tabla' : this.vista(),
  );
  protected readonly formatoDeLote = signal<'json' | 'tabla'>('json');
  protected readonly formatosDeLote = [{ id: 'json' }, { id: 'tabla' }] as const;
  protected readonly tiposDePlantilla = computed(() =>
    this.tipos().map((tipo) => ({ tipo, etiqueta: this.nombre(tipo) })),
  );
  private leerEntrada(texto: string) {
    if (this.distribucionAmplia() && this.modo !== 'manual') {
      const inicio = texto.trim().startsWith('{');
      if (this.formatoDeLote() === 'json' && !inicio) throw Error(this.i18n.t('carga.error.tablaEnModoJson'));
      if (this.formatoDeLote() === 'tabla' && inicio) throw Error(this.i18n.t('carga.error.jsonEnModoTabla'));
    }
    const estricto =
      this.distribucionAmplia() && this.formatoDeLote() === 'tabla'
        ? {
            etiqueta: this.nombre(this.tipo),
            requeridos: this.esquema()[this.tipo]?.items?.required ?? [],
          }
        : undefined;
    return leer(texto, this.tipo, this.campos(), estricto);
  }
  protected readonly vistasPrevias = ['Mapa', 'Tabla', 'Gráfica'] as const;
  protected elegirVista(vista: (typeof this.vistasPrevias)[number]) {
    this.resumenTabletaAbierto.set(false);
    if (vista !== 'Mapa' || !this.mapaDemasiadoGrande()) this.previaVerticalPlegada.set(false);
    if (vista === this.vistaActual() || (vista === 'Mapa' && this.mapaDemasiadoGrande())) return;
    if (this.distribucionAmplia()) this.seleccionarDetalle('');
    this.vista.set(vista);
  }
  protected seleccionarDetalle(ref: string) {
    if (this.distribucionAmplia() && this.seleccionado() !== ref) {
      this.detalleVista.set('resumen');
      this.limiteDetalle.set(100);
      this.panelDetalle()?.nativeElement.scrollTo({ top: 0 });
    }
    this.seleccionado.set(ref);
  }
  protected readonly lotesManuales = computed(() =>
    this.lotes().flatMap((lote, indice) =>
      lote.modo === 'manual'
        ? [{ indice, nombre: this.nombre(Object.keys(lote.datos).find((k) => k !== 'schemaVersion') ?? 'Registro') }]
        : [],
    ),
  );
  protected readonly faltaPermisoParaGuardar = computed(
    () => !this.disponibles().length || (this.plan()?.totales['sinPermiso'] ?? 0) > 0,
  );
  protected readonly loteYaGuardadoSinCambios = this.fachada.loteYaGuardadoSinCambios;
  protected readonly aplicando = this.fachada.aplicando;
  protected readonly estadoImportacion = computed(() => {
    if (this.aplicando()) return this.i18n.t('carga.estado.guardando');
    if (this.editando() !== null) return this.i18n.t('carga.estado.editando');
    if (!this.lotes().length) return this.i18n.t('carga.estado.sinDatos');
    if (this.ocupado()) return this.i18n.t('carga.estado.procesando');
    if (!this.preview()) return this.i18n.t('carga.estado.sinVistaPrevia');
    if (!this.plan()) return this.i18n.t('carga.estado.esperaVistaPrevia');
    if (this.loteYaGuardadoSinCambios()) return this.i18n.t('carga.estado.yaImportado');
    const total = this.plan()!.totales;
    if (total['sinPermiso']) return this.i18n.t('carga.estado.sinPermiso', { total: total['sinPermiso'] });
    if (total['errores']) return this.i18n.t('carga.estado.conErrores');
    if (!this.planConfirmable()) return this.i18n.t('carga.estado.conAvisos');
    return this.i18n.t('carga.estado.lista');
  });
  moneda = signal('');
  coleccion = signal('');
  persona = signal('');
  tiposDelPlan = computed(() => [...new Set(this.plan()?.registros.map((r) => r.coleccion))]);
  // El grafo identifica los nodos por colección y referencia. El plan devuelve ambas por separado.
  registrosDelPlan = computed(
    () => this.plan()?.registros.map((r) => ({ ...r, ref: r.coleccion + ':' + r.ref })) ?? [],
  );
  personasDelPlan = computed(() => this.registrosDelPlan().filter((r) => r.coleccion === 'people'));
  monedasDelPlan = computed(() =>
    this.distribucionAmplia()
      ? [...new Set([...this.relacionesDeVista().porRef.values()].map((r) => r.moneda).filter(Boolean))].sort()
      : [
          ...new Set(
            this.plan()
              ?.grafo.nodos.map((n) => n.moneda)
              .filter(Boolean),
          ),
        ],
  );
  referenciasVisibles = computed(() => {
    const seleccion = this.registros();
    const refs = new Set(seleccion.map((r) => r.ref));
    if (this.distribucionAmplia())
      for (const r of seleccion) {
        const fila = this.relacionesDeVista().porRef.get(r.ref);
        if (fila?.origen?.ref) refs.add(fila.origen.ref);
        if (fila?.destino?.ref) refs.add(fila.destino.ref);
        for (const relacion of fila?.relaciones ?? []) refs.add(relacion.extremo.ref);
        for (const ref of fila?.personas ?? []) refs.add(ref);
      }
    if (!this.filtro() && !this.moneda() && !this.coleccion() && !this.persona() && !this.buscar().trim())
      for (const n of this.plan()?.grafo.nodos ?? []) refs.add(n.ref);
    return refs;
  });
  descargarValidacion() {
    const plan = this.plan();
    if (!plan || !this.acceso()) return;
    descargarArchivo(
      'validacion.json',
      [JSON.stringify({ errores: plan.errores, totales: plan.totales, truncado: plan.truncado }, null, 2)],
      'application/json',
    );
  }
  metrica = signal<'saldo' | 'flujo' | 'componentes' | 'deudas'>('saldo');
  readonly desglose = computed(() => {
    const modo = this.metrica();
    if (modo === 'saldo' || modo === 'flujo') return [];
    const moneda = this.moneda();
    return desgloseDelLote(this.doc(), this.registros(), modo).filter((g) => !moneda || g.moneda === moneda);
  });
  buscar = signal('');
  etiquetas = computed(() => new Map(this.grafoVisible().nodos.map((n) => [n.ref, n.etiqueta])));
  protected readonly paginaDeGrafica = signal(0);
  protected readonly graficarPorCuenta = computed(() => this.metrica() === 'saldo' || this.metrica() === 'flujo');
  protected readonly seriesUltra = computed(() => {
    if (!this.graficarPorCuenta()) return [];
    const visibles = this.referenciasVisibles();
    const nodos = (this.plan()?.grafo.nodos ?? []).filter(
      (n) => visibles.has(n.ref) && n.moneda && (n.ref.startsWith('accounts:') || n.ref.startsWith('cards:')),
    );
    const maximos = new Map<string, number>();
    const valores = nodos.map((nodo) => {
      const puntos =
        this.metrica() === 'saldo'
          ? [
              { nombre: 'Antes', valor: nodo.saldoHoy },
              { nombre: 'Después', valor: nodo.saldoDespues },
            ]
          : [
              { nombre: 'Entradas', valor: nodo.entra },
              { nombre: 'Salidas', valor: nodo.sale },
            ];
      for (const punto of puntos)
        maximos.set(nodo.moneda, Math.max(maximos.get(nodo.moneda) ?? 0, Math.abs(Number(punto.valor)) || 0));
      return { nodo, puntos };
    });
    return valores.map(({ nodo, puntos }) => ({
      nodo,
      barras: puntos.map(({ nombre, valor }) => ({
        nombre,
        valor,
        ancho: (100 * (Math.abs(Number(valor)) || 0)) / (maximos.get(nodo.moneda) || 1),
      })),
    }));
  });
  protected readonly paginasGrafica = computed(() => Math.max(1, Math.ceil(this.seriesUltra().length / 5)));
  protected readonly indiceGrafica = computed(() => Math.min(this.paginaDeGrafica(), this.paginasGrafica() - 1));
  protected readonly filasGrafica = computed(() =>
    this.seriesUltra().slice(this.indiceGrafica() * 5, (this.indiceGrafica() + 1) * 5),
  );
  protected readonly paginasTabla = computed(() => Math.max(1, Math.ceil(this.registros().length / 100)));
  protected readonly metricasPrevias = [
    { id: 'componentes' },
    { id: 'deudas' },
    { id: 'saldo' },
    { id: 'flujo' },
  ] as const;
  protected elegirComparacion(metrica: (typeof this.metricasPrevias)[number]['id']) {
    if (metrica !== this.metrica()) this.seleccionarDetalle('');
    this.metrica.set(metrica);
    this.paginaDeGrafica.set(0);
  }
  private readonly importeGrafica = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 });
  protected valorDeBarra(valor: string | null, moneda: string) {
    if (valor === null || valor === '') return this.tx('sinDato');
    const numero = Number(valor);
    return moneda + ' ' + (Number.isFinite(numero) ? this.importeGrafica.format(numero) : valor);
  }
  comparacion = computed(() => {
    const visibles = new Set(this.filas().map((r) => r.ref));
    const nodos =
      this.plan()?.grafo.nodos.filter(
        (n) => visibles.has(n.ref) && n.moneda && (n.ref.startsWith('accounts:') || n.ref.startsWith('cards:')),
      ) ?? [];
    const maximos = new Map<string, number>();
    const series = nodos.map((nodo) => {
      const valores =
        this.metrica() === 'saldo'
          ? ([
              ['Antes', nodo.saldoHoy],
              ['Después', nodo.saldoDespues],
            ] as const)
          : ([
              ['Entradas', nodo.entra],
              ['Salidas', nodo.sale],
            ] as const);
      maximos.set(
        nodo.moneda,
        Math.max(maximos.get(nodo.moneda) ?? 0, ...valores.map(([, v]) => Math.abs(Number(v)) || 0)),
      );
      return { nodo, valores };
    });
    return series.map(({ nodo, valores }) => ({
      nodo,
      barras: valores.map(([nombre, valor]) => ({
        nombre,
        valor,
        ancho: (Math.abs(Number(valor)) / (maximos.get(nodo.moneda) || 1)) * 100,
      })),
    }));
  });
  readonly ocupado = this.fachada.ocupado;
  readonly mensaje = this.fachada.mensaje;
  confirmacion = signal<'aplicar' | number | null>(null);
  private readonly claveRecibo =
    'finanzas.recibo.' + JSON.stringify([this.store.user()?.id, this.store.organization()?.id]);
  private recuperarRecibo() {
    try {
      return sessionStorage.getItem(this.claveRecibo) ?? '';
    } catch {
      return '';
    }
  }
  private readonly destinos = signal(this.recuperarDestinos());
  private recuperarDestinos() {
    try {
      const datos = JSON.parse(sessionStorage.getItem(this.claveRecibo + '.destinos') ?? 'null');
      return datos?.resumen === this.recuperarRecibo() && typeof datos.texto === 'string' ? String(datos.texto) : '';
    } catch {
      return '';
    }
  }
  resultado = signal(this.recuperarRecibo());
  async aceptar() {
    const accion = this.confirmacion();
    this.confirmacion.set(null);
    if (!this.acceso() || accion === null) return;
    if (accion === 'aplicar') await this.enviar(false, true);
    else this.editar(accion, true);
  }
  descargarRecibo() {
    if (!this.acceso() || !this.resultado()) return;
    descargarArchivo(
      'comprobante-importacion.txt',
      [this.resultado(), this.preview() ? this.destinos() : ''],
      'text/plain;charset=utf-8',
    );
  }
  seleccionado = signal('');
  nodo = computed(() =>
    (this.distribucionAmplia() ? this.grafoVisible().nodos : this.plan()?.grafo.nodos)?.find(
      (n) => n.ref === this.seleccionado(),
    ),
  );
  enlaces = computed(() =>
    (this.distribucionAmplia() ? this.grafoVisible().enlaces : this.plan()?.grafo.enlaces)
      ?.filter(
        (e) =>
          [e.desde, e.hacia].includes(this.seleccionado()) &&
          this.referenciasVisibles().has(e.desde) &&
          this.referenciasVisibles().has(e.hacia),
      )
      .slice(0, 100),
  );
  protected detalleRelacionado(desde: string, hacia: string) {
    const actual = this.seleccionado();
    const ref = desde === actual ? hacia : desde;
    const grafo = this.grafoVisible(),
      visibles = this.referenciasVisibles();
    const nodo = grafo.nodos.find((n) => n.ref === ref);
    const inversion = this.relacionesDeVista().inversiones.get(ref);
    let vista: 'resumen' | 'movimientos' | 'flujo' | null = null;
    if (nodo && visibles.has(ref)) {
      if (
        nodo.saldoHoy != null ||
        nodo.saldoDespues != null ||
        this.relacionesDeVista().porRef.get(ref)?.monto ||
        inversion?.movimientos.length ||
        inversion?.ultimoCorte ||
        inversion?.entidad
      )
        vista = 'resumen';
      else if (this.plan()?.detalles.some((d) => d.ref === ref && d.movimientos.length)) vista = 'movimientos';
      else if (
        grafo.enlaces.some(
          (e) =>
            (e.desde === ref && e.hacia !== actual && visibles.has(e.hacia)) ||
            (e.hacia === ref && e.desde !== actual && visibles.has(e.desde)),
        )
      )
        vista = 'flujo';
    }
    return { ref, vista };
  }
  protected abrirRelacionado(ref: string, vista: 'resumen' | 'movimientos' | 'flujo' | null) {
    if (vista) vista = this.detalleRelacionado(this.seleccionado(), ref).vista;
    if (!vista) return;
    this.seleccionarDetalle(ref);
    this.detalleVista.set(vista);
  }
  protected claseDelSubtotal(clase: string) {
    return this.etiqueta('carga.clase.', clase);
  }
  detalleCompleto = computed(
    () =>
      (this.distribucionAmplia() ? this.prestamoElegido()?.movimientos : undefined) ??
      this.inversionElegida()?.movimientos ??
      this.plan()?.detalles.find((d) => d.ref === this.seleccionado())?.movimientos ??
      [],
  );
  readonly totalesDetalle = computed(() => subtotales(this.detalleCompleto()));
  readonly detalleVista = signal<'resumen' | 'flujo' | 'movimientos'>('resumen');
  readonly limiteDetalle = signal(100);
  readonly movimientos = computed(() => this.detalleCompleto().slice(0, this.limiteDetalle()));
  protected readonly movimientosDelPanel = computed(() => this.describirMovimientos(this.movimientos()));
  registrosDelFlujo(enlace: { desde: string; hacia: string; moneda: string }) {
    return this.describirMovimientos(this.detalleCompleto()).filter(
      (m) => m.origen?.ref === enlace.desde && m.destino?.ref === enlace.hacia && m.moneda === enlace.moneda,
    );
  }
  private describirMovimientos(movimientos: ReturnType<typeof this.detalleCompleto>) {
    return movimientos.map((m) => {
      const fila = this.relacionesDeVista().porRef.get(
        (this.inversionElegida() ? 'investments.operations:' : 'movements:') + m.ref,
      );
      const esPago = m.clase === 'CardPayment';
      const sinNombre = !m.descripcion?.trim() || /\bundefined\b/i.test(m.descripcion);
      const concepto =
        sinNombre && esPago
          ? this.tx('pagoTarjeta') + (fila?.destino ? ' · ' + fila.destino.etiqueta : '')
          : fila?.concepto || (sinNombre ? fila?.tipo || this.tx('movimiento') : m.descripcion);
      return {
        ...m,
        concepto,
        tipo: fila?.tipo || (esPago ? this.tx('pagoTarjeta') : m.clase),
        origen: fila?.origen,
        destino: fila?.destino,
      };
    });
  }
  readonly familias = computed(() => {
    const grupos = new Map<string, ReturnType<typeof this.filas>>();
    for (const fila of this.filas()) {
      const grupo = grupos.get(fila.coleccion) ?? [];
      grupo.push(fila);
      grupos.set(fila.coleccion, grupo);
    }
    return Array.from(grupos, ([coleccion, filas]) => ({ coleccion, filas }));
  });
  rutas = computed(() => {
    const enlaces = this.enlaces() ?? [];
    const maximos = new Map<string, number>();
    for (const e of enlaces) maximos.set(e.moneda, Math.max(maximos.get(e.moneda) ?? 0, Math.abs(Number(e.monto))));
    return enlaces.map((e) => ({ ...e, grosor: 1 + (5 * Math.abs(Number(e.monto))) / (maximos.get(e.moneda) || 1) }));
  });
  filtro = signal('');
  pagina = signal(0);
  registros = computed(() => {
    const texto = this.buscar().trim().toLocaleLowerCase();
    const monedas = new Map(this.plan()?.grafo.nodos.map((n) => [n.ref, n.moneda]));
    for (const tipo of ['movements', 'obligations']) {
      const filas = this.doc()[tipo];
      if (!Array.isArray(filas)) continue;
      for (const fila of filas) {
        if (!fila?.currency) continue;
        monedas.set(tipo + ':' + fila.ref, String(fila.currency).toUpperCase());
        if (tipo === 'obligations' && Array.isArray(fila.entries))
          for (const asiento of fila.entries)
            monedas.set('obligations.entries:' + asiento.ref, String(fila.currency).toUpperCase());
      }
    }
    const persona = this.persona();
    const relacionados = new Set([persona]);
    if (persona)
      for (const e of this.plan()?.grafo.enlaces ?? []) {
        if (e.desde === persona) relacionados.add(e.hacia);
        if (e.hacia === persona) relacionados.add(e.desde);
      }
    return this.registrosDelPlan().filter((r) => {
      const extra = this.distribucionAmplia() ? this.relacionesDeVista().porRef.get(r.ref) : undefined;
      return (
        (!this.filtro() || r.estado === this.filtro()) &&
        (!this.moneda() || (extra?.moneda || monedas.get(r.ref)) === this.moneda()) &&
        (!this.coleccion() || r.coleccion === this.coleccion()) &&
        (!persona || relacionados.has(r.ref) || (extra?.personas.includes(persona) ?? false)) &&
        [
          r.ref,
          r.etiqueta,
          this.nombre(r.coleccion),
          extra?.concepto ?? '',
          extra?.fecha ?? '',
          extra?.monto ?? '',
          extra?.origen?.etiqueta ?? '',
          extra?.destino?.etiqueta ?? '',
          extra?.vinculo ?? '',
          ...(extra?.relaciones.map(({ etiqueta, extremo }) => etiqueta + ' ' + extremo.etiqueta) ?? []),
          ...(extra?.datos.map(({ etiqueta, valor }) => etiqueta + ' ' + valor) ?? []),
        ].some((v) => v.toLocaleLowerCase().includes(texto))
      );
    });
  });
  protected limpiarFiltrosDeVista(busqueda: HTMLInputElement): void {
    this.coleccion.set('');
    this.moneda.set('');
    this.persona.set('');
    this.filtrar('', '');
    busqueda.focus({ preventScroll: true });
  }

  filtrar(estado: string, texto: string) {
    this.filtro.set(estado);
    this.buscar.set(texto);
    this.paginaDeGrafica.set(0);
    this.pagina.set(0);
    if (!this.registros().some((r) => r.ref === this.seleccionado()))
      this.seleccionarDetalle(this.distribucionAmplia() ? '' : (this.registros()[0]?.ref ?? ''));
  }
  filas = computed(() => this.registros().slice(100 * this.pagina(), 100 * (this.pagina() + 1)));
  readonly deudas = this.fachada.deudas;
  readonly existentes = computed<Partial<Record<string, Fila[]>>>(() => {
    if (!this.permisos.permiteModo('manual')) return {};
    const datos = this.store.data();
    return registrosExistentes({
      personas: datos.people,
      categorias: () => this.store.categories(),
      cuentas: datos.accounts,
      deudas: () => this.deudas(),
      permite: (permiso) => this.permisos.permite(permiso),
    });
  });

  referencias(destino: string): Fila[] {
    if (!this.preview()) return this.existentes()[destino] ?? [];
    return referenciasDeDestino(destino, this.doc(), this.existentes());
  }
  private readonly busquedas = new WeakMap<Record<string, string>, Record<string, string>>();

  opcionesDeReferencia(destino: string) {
    return opcionesDeReferencias(this.referencias(destino), this.nombre(destino));
  }

  protected valorDeReferenciaSeleccionada(k: string, destino: string): string | null {
    const ref = this.fila[k];
    return ref ? (this.opcionesDeReferencia(destino).find((opcion) => opcion.ref === ref)?.label ?? null) : null;
  }

  textoDeReferencia(k: string, destino: string): string {
    const seleccion = this.fila[k];
    if (!seleccion) return this.busquedas.get(this.fila)?.[k] ?? '';
    const opcion = this.opcionesDeReferencia(destino).find((o) => o.ref === seleccion);
    return opcion?.label ?? this.i18n.t('carga.error.referenciaNoDisponible');
  }

  buscarReferencia(k: string, destino: string, texto: string) {
    const busquedas = this.busquedas.get(this.fila) ?? {};
    busquedas[k] = texto;
    this.busquedas.set(this.fila, busquedas);
    this.fila[k] = this.opcionesDeReferencia(destino).find((o) => o.label === texto)?.ref ?? '';
  }

  referenciasValidas() {
    return Object.entries(this.campos()).every(([k, campo]) => {
      const destino = campo['x-ref'];
      if (!destino) return true;
      if (!this.fila[k]) return !this.campoRequerido(k) && !this.busquedas.get(this.fila)?.[k];
      return this.opcionesDeReferencia(destino).some((o) => o.ref === this.fila[k]);
    });
  }

  puedeEditar = computed(() => this.preview() && this.disponibles().some((m) => m.id === 'manual'));
  readonly editando = this.fachada.editando;
  cancelar() {
    this.editando.set(null);
    this.fila = {};
    this.formularioManual()?.resetForm({});
  }
  editar(i: number, confirmado = false) {
    const lote = this.lotes()[i];
    if (!this.puedeEditar() || lote?.modo !== 'manual' || this.ocupado()) return;
    const tipo = this.tipos().find((k) => lote.datos[k]);
    if (!tipo) return;
    if (!confirmado && Object.values(this.fila).some(Boolean)) return this.confirmacion.set(i);
    this.cambiarModo('manual');
    this.tipo = tipo;
    this.fila = Object.fromEntries(
      Object.entries((lote.datos[tipo] as Fila[])[0]).map(([k, v]) => [
        k,
        typeof v === 'string' ? v : JSON.stringify(v),
      ]),
    );
    this.plan.set(null);
    this.editando.set(i);
  }
  plantilla(formato: 'csv' | 'json', coleccion = this.tipo) {
    const campos = coleccion === this.tipo ? this.campos() : (this.esquema()[coleccion]?.items?.properties ?? {});
    const requeridos = this.esquema()[coleccion]?.items?.required ?? [];
    descargarArchivo(
      coleccion + '.' + formato,
      [contenidoDePlantilla(formato, coleccion, campos, requeridos)],
      formato === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
    );
  }
  protected plantillaGeneral() {
    descargarArchivo(
      'plantilla-lote-finanzas.json',
      [contenidoDeLoteVacio(this.tipos())],
      'application/json;charset=utf-8',
    );
  }
  protected readonly cargandoFormato = this.fachada.cargandoFormato;
  constructor() {
    effect(() => {
      if (!this.acceso()) this.limpiar();
    });
    effect((alCambiar) => {
      if (!this.distribucionAmplia() || !this.preview() || !this.lotes().length || this.editando() !== null) return;
      const doc = this.doc();
      const timer = setTimeout(() => {
        if (this.doc() === doc && !this.plan()) void this.enviar(true);
      }, 250);
      alCambiar(() => clearTimeout(timer));
    });
    if (this.acceso()) void this.iniciar();
  }
  async iniciar() {
    await this.fachada.cargarFormato();
    this.recibirExtracto();
  }
  private recibirExtracto() {
    if (!this.tipos().length || this.lotes().length) return;
    const lote = this.entrega.recoger();
    if (!lote) return;
    try {
      this.cambiarModo(lote.modo);
      this.agregar(lote.modo, lote.datos);
    } catch (e) {
      this.error(e);
    }
  }
  limpiar() {
    this.cancelar();
    this.actualizar([]);
    this.texto = '';
    this.fila = {};
    if (!this.distribucionAmplia()) this.pasoMovil.set('preparar');
  }
  actualizar(lotes: Lote[]) {
    this.fachada.actualizar(lotes, {
      tipos: this.tipos(),
      esquema: this.esquema(),
      existentes: this.existentes,
    });
    this.moneda.set('');
    this.coleccion.set('');
    this.persona.set('');
    this.pagina.set(0);
    this.filtro.set('');
    this.seleccionado.set('');
    this.paginaDeGrafica.set(0);
    this.confirmacion.set(null);
    this.mensaje.set('');
  }
  agregar(modo: Modo, datos: Fila) {
    if (!this.permisos.permiteModo(modo)) return;
    this.actualizar([...this.lotes(), { modo, datos }]);
    if (!this.distribucionAmplia() && this.lotes().length) this.pasoMovil.set('resumen');
  }
  async archivo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.ocupado()) return;
    try {
      const texto = await this.fachada.leerArchivo(file);
      if (texto !== undefined) this.agregar('archivo', this.leerEntrada(texto));
    } catch (e) {
      this.error(e);
    }
  }
  error(e: unknown) {
    if (e instanceof SyntaxError) this.mensaje.set(this.i18n.t('carga.error.sintaxisJson'));
    else this.mensaje.set(e instanceof Error ? e.message : this.i18n.t('carga.error.datosInvalidos'));
  }
  agregarEntrada() {
    try {
      if (this.modo === 'manual') {
        if (!this.referenciasValidas()) throw Error(this.i18n.t('carga.error.referenciaRequerida'));
        const fila = Object.fromEntries(
          Object.entries(this.fila)
            .filter(([k, v]) => v?.trim() && Object.hasOwn(this.campos(), k))
            .map(([k, v]) => [k, valor(v.trim(), this.campos()[k])]),
        );
        if (this.esCargoCartera()) {
          if (Object.keys(this.campos()).some((k) => this.campoRequerido(k) && fila[k] == null))
            throw Error(this.i18n.t('carga.error.carteraCampos'));
          if (fila['effect'] !== 'Neutral' || fila['flow'] !== 'Outflow' || fila['cardBucket'] !== 'BalanceTransfer')
            throw Error(this.i18n.t('carga.error.carteraNeutral'));
        }
        if ('capitalPagado' in this.campos() && (!fila['capitalPagado'] || !fila['interesesPagados']))
          throw Error(this.i18n.t('carga.error.capitalEIntereses'));
        const datos = { schemaVersion: 1, [this.tipo]: [fila] };
        const i = this.editando();
        if (i === null) this.agregar('manual', datos);
        else if (this.puedeEditar())
          this.actualizar(this.lotes().map((l, j) => (i === j ? { modo: 'manual', datos } : l)));
        this.cancelar();
        if (!this.distribucionAmplia() && this.lotes().length) this.pasoMovil.set('resumen');
      } else if (this.modo === 'pegar') {
        this.agregar('pegar', this.leerEntrada(this.texto));
        this.texto = '';
      }
    } catch (e) {
      this.error(e);
    }
  }
  async enviar(ver: boolean, confirmado = false, boton?: EventTarget | null) {
    const resultado = await this.fachada.enviar(ver, confirmado);
    switch (resultado.tipo) {
      case 'confirmar':
        this.confirmacion.set('aplicar');
        break;
      case 'borrador-cambio':
        this.mensaje.set(this.i18n.t('carga.envio.borradorCambio'));
        break;
      case 'error': {
        const estado = resultado.estado;
        if (!ver && (estado == null || estado === 0 || estado === 408 || estado >= 500)) {
          this.mensaje.set(
            this.i18n.t(this.preview() ? 'carga.envio.sinComprobanteConVista' : 'carga.envio.sinComprobante'),
          );
          break;
        }
        this.mensaje.set(
          this.i18n.t(resultado.estado === 403 ? 'carga.envio.sinPermisos' : 'carga.envio.noVerificada'),
        );
        break;
      }
      case 'vista-previa': {
        const plan = resultado.plan;
        this.moneda.set('');
        this.coleccion.set('');
        this.persona.set('');
        this.buscar.set('');
        this.filtro.set('');
        this.pagina.set(0);
        this.previaVerticalPlegada.set(false);
        if (this.tabletaHorizontal() && !plan.errores.length) this.pestanaTableta.set('previa');
        if (!this.distribucionAmplia()) this.pasoMovil.set('previa');
        const prioritaria = this.distribucionAmplia()
          ? plan.grafo.nodos.find(
              (n) => n.tipo === 'account' && plan.grafo.enlaces.some((e) => e.desde === n.ref || e.hacia === n.ref),
            )
          : undefined;
        this.seleccionado.set(this.tabletaHorizontal() ? '' : (prioritaria?.ref ?? plan.grafo.nodos[0]?.ref ?? ''));
        if (boton instanceof HTMLElement && !this.distribucionAmplia() && !plan.errores.length) {
          afterNextRender(
            () => {
              const { activeElement, body } = boton.ownerDocument;
              // El botón puede perder el foco mientras espera deshabilitado; no interrumpir si ya se eligió otro control.
              if (
                this.plan() === plan &&
                !this.distribucionAmplia() &&
                (activeElement === boton || activeElement === body)
              ) {
                this.enfocarSeccionMovil(this.encabezadoPrevia()?.nativeElement);
              }
            },
            { injector: this.inyector },
          );
        }
        break;
      }
      case 'aplicado':
        this.presentarRecibo(resultado.recibo);
        break;
    }
  }

  private presentarRecibo(r: ReciboDeCarga) {
    this.limpiar();
    const resumen = this.i18n.t('carga.recibo.resumen', {
      creados: r.creados,
      enlazados: r.enlazados,
      omitidos: r.omitidos,
    });
    const huella = r.hashDelArchivo ? ' · ' + this.i18n.t('carga.recibo.huella', { huella: r.hashDelArchivo }) : '';
    this.resultado.set(resumen + huella);
    if (!this.distribucionAmplia()) this.pasoMovil.set('resumen');
    const texto =
      this.preview() && r.destinos?.length
        ? '\n\n' + this.i18n.t('carga.recibo.destinos') + '\n' + JSON.stringify(r.destinos, null, 2)
        : '';
    this.destinos.set(texto);
    try {
      sessionStorage.removeItem(this.claveRecibo + '.destinos');
      sessionStorage.setItem(this.claveRecibo, this.resultado());
      if (texto)
        sessionStorage.setItem(this.claveRecibo + '.destinos', JSON.stringify({ resumen: this.resultado(), texto }));
    } catch {
      /* El comprobante sigue disponible en pantalla. */
    }
    void this.boot.initialize();
  }
}
