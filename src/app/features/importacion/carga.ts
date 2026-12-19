import { leerTextoDeArchivo } from './entrada-tabular';
import { relacionarVistaPrevia } from './tabla-del-lote';
import { NgTemplateOutlet } from '@angular/common';
import { conciliaSaldo, desgloseDelLote, subtotales } from './conciliacion';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmTextarea } from '@spartan-ng/helm/textarea';
import { UiSelectComponent } from '@ui/select';
import { IconComponent } from '@ui/icon';
import { HlmAutocompleteImports } from '@spartan-ng/helm/autocomplete';
import { ApiObligation, OBLIGATION_DIRECTION } from '@core/api/obligations.api';
import { Component, inject, signal, computed, effect, DestroyRef, viewChild, ElementRef } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Pantalla } from '@ui/pantalla';
import { MapaDeCargaComponent, estilosDelMapa } from './mapa-de-carga';
import { ConfirmDialogComponent } from '@ui/confirm-dialog/confirm-dialog';
import { firstValueFrom, retry, throwError, timer } from 'rxjs';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { API_ROUTES } from '@core/api/api-routes';
import { P } from '@core/modelo/permissions';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state/store';
import { RemoteBootstrap } from '@core/session/remote-bootstrap';
import { Campo, Fila, Modo, Lote, Plan, leer, unir, valor } from './borrador';

const nombres: Record<string, string> = {
  purchaseRef: 'Compra compartida a la que corresponde el cargo',
  shares: 'Reparto por personas',
  capitalPagado: 'Abono a capital',
  interesesPagados: 'Intereses pagados',
  people: 'Personas',
  cards: 'Tarjetas',
  accounts: 'Cuentas',
  categories: 'Categorías',
  obligations: 'Deudas y préstamos',
  'obligations.entries': 'Asientos de deuda',
  movements: 'Movimientos',
  investments: 'Inversiones',
  'investments.operations': 'Operaciones de inversión',
  'investments.valuations': 'Valorizaciones',
  budgets: 'Presupuestos',
  recurrences: 'Recurrencias',
  name: 'Nombre',
  email: 'Correo',
  notes: 'Notas',
  relationship: 'Relación',
  ref: 'Referencia única',
  kind: 'Clase',
  currency: 'Moneda',
  amount: 'Monto',
  date: 'Fecha',
  description: 'Descripción',
  type: 'Tipo',
  principal: 'Capital',
  counterpartyRef: 'Persona',
  accountRef: 'Cuenta',
  cardRef: 'Tarjeta',
  categoryRef: 'Categoría',
  obligationRef: 'Deuda',
  issuerRef: 'Emisor',
  direction: 'Dirección',
  openedOn: 'Apertura',
  dueOn: 'Vencimiento',
  creditLimit: 'Cupo',
  paymentDueDay: 'Día de pago',
  statementDay: 'Día de corte',
  purchaseApr: 'Tasa anual de compras',
  flow: 'Flujo',
  effect: 'Efecto',
  status: 'Estado',
  entries: 'Abonos y ajustes',
  operations: 'Operaciones',
  valuations: 'Valorizaciones',
  nuevos: 'Nuevos',
  enlazan: 'Vinculados',
  duplicados: 'Duplicados',
  errores: 'Errores',
  sinPermiso: 'Sin permiso',
  monthlyLimit: 'Límite mensual',
  instrumentType: 'Instrumento',
  risk: 'Riesgo',
  frequency: 'Frecuencia',
  interval: 'Intervalo',
  start: 'Inicio',
  end: 'Fin',
  installments: 'Cuotas totales',
  paidInstallments: 'Cuotas pagadas al corte (no genera pagos)',
  isActive: 'Activo',
  institution: 'Entidad',
  lastFour: 'Últimos cuatro dígitos',
};
@Component({
  selector: 'fin-carga',
  host: { 'data-page': 'import', '[attr.data-dispositivo]': 'pantalla.dispositivo()' },
  imports: [
    NgTemplateOutlet,
    FormsModule,
    ConfirmDialogComponent,
    HlmAutocompleteImports,
    HlmButton,
    HlmInput,
    HlmTextarea,
    UiSelectComponent,
    IconComponent,
    MapaDeCargaComponent,
  ],
  templateUrl: './carga.html',
  styleUrls: ['./carga.css', './carga-ultra.css', './carga-detalle.css'],
})
export class CargaComponent {
  protected readonly formularioManual = viewChild<NgForm>('form');
  private readonly panelDetalle = viewChild<ElementRef<HTMLElement>>('panelDetalle');
  protected readonly pantalla = inject(Pantalla);
  protected readonly ultra = computed(() => this.pantalla.dispositivo() === 'ultra');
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
  private api = inject(API_TRANSPORT);
  private store = inject(AppStore);
  private boot = inject(RemoteBootstrap);
  private destroy = inject(DestroyRef);
  private flags = inject(FEATURES);
  private caps = inject(CAPABILITIES);
  private contexto = computed(() =>
    JSON.stringify([this.store.user()?.id, this.store.organization()?.id, this.store.user()?.capabilities]),
  );
  private origen = this.contexto();
  readonly acceso = () =>
    this.flags.enabled('import') && this.caps.allows(P.importacion.ver) && this.origen === this.contexto();
  readonly preview = () => this.acceso() && this.caps.allows(P.importacion.previsualizar);
  readonly modos: { id: Modo; nombre: string; permiso: string }[] = [
    { id: 'archivo', nombre: 'Subir archivo', permiso: P.importacion.archivos },
    { id: 'manual', nombre: 'Crear manualmente', permiso: P.importacion.manual },
    { id: 'pegar', nombre: 'Pegar datos', permiso: P.importacion.pegar },
  ];
  protected readonly estadosDeFiltro = [
    { value: '', label: 'Todos los estados' },
    { value: 'nuevo', label: 'Nuevos' },
    { value: 'enlaza', label: 'Vinculados' },
    { value: 'duplicado', label: 'Duplicados' },
    { value: 'error', label: 'Errores' },
    { value: 'sinPermiso', label: 'Sin permiso' },
  ];
  protected readonly opcionesDeTipo = computed(() =>
    this.tipos().map((value) => ({ value, label: this.nombre(value) })),
  );
  protected readonly opcionesDeFiltroTipo = computed(() => [
    { value: '', label: 'Todos los tipos' },
    ...this.tiposDelPlan().map((value) => ({ value, label: this.nombre(value) })),
  ]);
  protected readonly opcionesDeFiltroMoneda = computed(() => [
    { value: '', label: 'Todas las monedas' },
    ...this.monedasDelPlan().map((value) => ({ value, label: value })),
  ]);
  protected readonly opcionesDeFiltroPersona = computed(() => [
    { value: '', label: 'Todas las personas' },
    ...this.personasDelPlan().map((n) => ({ value: n.ref, label: n.etiqueta })),
  ]);
  protected opcionesDelCampo(campo: Campo) {
    return [
      { value: '', label: 'Elegir' },
      ...(campo.enum ?? ['true', 'false']).map((value) => ({
        value: String(value),
        label: value === 'true' ? 'Sí' : value === 'false' ? 'No' : String(value),
      })),
    ];
  }

  disponibles = computed(() => this.modos.filter((m) => this.acceso() && this.caps.allows(m.permiso)));
  modo: Modo | undefined = this.disponibles()[0]?.id;
  esquema = signal<Record<string, Campo>>({});
  tipos = computed(() => Object.keys(this.esquema()).filter((k) => this.esquema()[k].items?.properties));
  tipo = 'people';
  campos = (): Record<string, Campo> => {
    const campos = this.esquema()[this.tipo]?.items?.properties ?? {};
    return this.tipo === 'movements' &&
      this.modo === 'manual' &&
      this.fila['kind'] === 'LoanRepayment' &&
      this.fila['obligationRef']?.startsWith('vinculo:')
      ? { ...campos, capitalPagado: { type: 'string' }, interesesPagados: { type: 'string' } }
      : campos;
  };
  keys = Object.keys;
  entries = Object.entries;
  nombre = (k: string) => nombres[k] ?? k;
  texto = '';
  fila: Record<string, string> = {};
  lotes = signal<Lote[]>([]);
  doc = signal<Fila>({});
  plan = signal<Plan | null>(null);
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
    return this.estadosDeFiltro.find((e) => e.value === estado)?.label ?? estado;
  }
  readonly descuadres = computed(() => this.plan()?.grafo.nodos.filter((n) => !conciliaSaldo(n)) ?? []);
  readonly planConfirmable = computed(() => !!this.plan()?.puedeConfirmar && !this.descuadres().length);
  private documentoValidado = '';
  vista = signal<'Mapa' | 'Tabla' | 'Gráfica'>(
    globalThis.matchMedia?.('(max-width: 599px)').matches ? 'Tabla' : 'Mapa',
  );
  protected readonly formatoDeLote = signal<'json' | 'tabla'>('json');
  protected readonly formatosDeLote = [
    { id: 'json', nombre: 'Lote JSON' },
    { id: 'tabla', nombre: 'Tabla CSV / Excel' },
  ] as const;
  protected readonly tiposDePlantilla = computed(() =>
    this.tipos().map((tipo) => ({ tipo, etiqueta: this.nombre(tipo) })),
  );
  private leerEntrada(texto: string) {
    if (this.ultra() && this.modo !== 'manual') {
      const inicio = texto.trim().startsWith('{');
      if (this.formatoDeLote() === 'json' && !inicio)
        throw Error('Para pegar o subir una tabla CSV, selecciona Tabla CSV / Excel y el tipo de registro.');
      if (this.formatoDeLote() === 'tabla' && inicio)
        throw Error('Este contenido es un JSON. Selecciona Lote JSON para incluir todos los tipos.');
    }
    const estricto =
      this.ultra() && this.formatoDeLote() === 'tabla'
        ? {
            etiqueta: this.nombre(this.tipo),
            requeridos: this.esquema()[this.tipo]?.items?.required ?? [],
          }
        : undefined;
    return leer(texto, this.tipo, this.campos(), estricto);
  }
  protected readonly vistasPrevias = ['Mapa', 'Tabla', 'Gráfica'] as const;
  protected elegirVista(vista: (typeof this.vistasPrevias)[number]) {
    if (vista === this.vista()) return;
    if (this.ultra()) this.seleccionarDetalle('');
    this.vista.set(vista);
  }
  protected seleccionarDetalle(ref: string) {
    if (this.ultra() && this.seleccionado() !== ref) {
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
  protected readonly faltaPermisoParaGuardar = computed(() => (this.plan()?.totales['sinPermiso'] ?? 0) > 0);
  protected readonly loteYaGuardadoSinCambios = computed(() => {
    const plan = this.plan();
    return !!plan?.aplicadoAntes && !plan.totales['nuevos'] && !plan.totales['errores'] && !plan.totales['sinPermiso'];
  });
  protected readonly estadoImportacion = computed(() => {
    if (this.editando() !== null) return 'Guarda o cancela la edición antes de confirmar.';
    if (!this.lotes().length) return 'Agrega datos para revisar el borrador.';
    if (this.ocupado()) return 'Procesando el lote…';
    if (!this.preview()) return 'Tu perfil no tiene vista previa. Se validará al confirmar.';
    if (!this.plan()) return 'Espera la vista previa antes de confirmar.';
    if (this.loteYaGuardadoSinCambios()) return 'Este lote ya se importó. No hay registros nuevos que guardar.';
    const total = this.plan()!.totales;
    if (total['sinPermiso']) return 'Tu acceso no permite importar ' + total['sinPermiso'] + ' registros.';
    if (total['errores']) return 'Corrige los errores de la vista previa antes de confirmar.';
    if (!this.planConfirmable()) return 'Revisa los avisos del resumen antes de confirmar.';
    return 'Lista para confirmar. Aún no se guardó nada.';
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
    this.ultra()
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
    if (this.ultra())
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
    const enlace = document.createElement('a');
    enlace.download = 'validacion.json';
    enlace.href = URL.createObjectURL(
      new Blob([JSON.stringify({ errores: plan.errores, totales: plan.totales, truncado: plan.truncado }, null, 2)], {
        type: 'application/json',
      }),
    );
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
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
    { id: 'componentes', nombre: 'Capital, intereses y cargos' },
    { id: 'deudas', nombre: 'Deudas' },
    { id: 'saldo', nombre: 'Saldos' },
    { id: 'flujo', nombre: 'Entradas y salidas' },
  ] as const;
  protected elegirComparacion(metrica: (typeof this.metricasPrevias)[number]['id']) {
    if (metrica !== this.metrica()) this.seleccionarDetalle('');
    this.metrica.set(metrica);
    this.paginaDeGrafica.set(0);
  }
  private readonly importeGrafica = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 });
  protected valorDeBarra(valor: string | null, moneda: string) {
    if (valor === null || valor === '') return 'Sin dato';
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
  ocupado = signal(false);
  mensaje = signal('');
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
    const enlace = document.createElement('a');
    enlace.download = 'comprobante-importacion.txt';
    enlace.href = URL.createObjectURL(
      new Blob([this.resultado(), this.preview() ? this.destinos() : ''], { type: 'text/plain;charset=utf-8' }),
    );
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  }
  seleccionado = signal('');
  nodo = computed(() =>
    (this.ultra() ? this.grafoVisible().nodos : this.plan()?.grafo.nodos)?.find((n) => n.ref === this.seleccionado()),
  );
  enlaces = computed(() =>
    (this.ultra() ? this.grafoVisible().enlaces : this.plan()?.grafo.enlaces)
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
    return (
      (
        {
          CardPayment: 'Pago de tarjeta',
          CardPurchase: 'Compra con tarjeta',
          LoanRepayment: 'Pago de préstamo',
          LoanDisbursement: 'Desembolso',
          TransferIn: 'Traslado recibido',
          TransferOut: 'Traslado enviado',
          Income: 'Ingreso',
          Expense: 'Gasto',
          CardFee: 'Cargo de tarjeta',
          CardInterest: 'Interés de tarjeta',
          OpeningBalance: 'Saldo inicial',
          Contribution: 'Aporte',
          Withdrawal: 'Retiro',
          Buy: 'Compra',
          Sell: 'Venta',
          Dividend: 'Dividendo',
          Fee: 'Comisión',
          CardCashAdvance: 'Avance de tarjeta',
        } as Record<string, string>
      )[clase] ?? clase
    );
  }
  detalleCompleto = computed(
    () =>
      (this.ultra() ? this.prestamoElegido()?.movimientos : undefined) ??
      this.inversionElegida()?.movimientos ??
      this.plan()?.detalles.find((d) => d.ref === this.seleccionado())?.movimientos ??
      [],
  );
  readonly totalesDetalle = computed(() => subtotales(this.detalleCompleto()));
  readonly detalleVista = signal<'resumen' | 'flujo' | 'movimientos'>('resumen');
  readonly limiteDetalle = signal(100);
  readonly movimientos = computed(() => this.detalleCompleto().slice(0, this.limiteDetalle()));
  protected readonly movimientosDelPanel = computed(() =>
    this.movimientos().map((m) => {
      const fila = this.relacionesDeVista().porRef.get(
        (this.inversionElegida() ? 'investments.operations:' : 'movements:') + m.ref,
      );
      const esPago = m.clase === 'CardPayment';
      const sinNombre = !m.descripcion?.trim() || /\bundefined\b/i.test(m.descripcion);
      const concepto =
        sinNombre && esPago
          ? 'Pago de tarjeta' + (fila?.destino ? ' · ' + fila.destino.etiqueta : '')
          : fila?.concepto || (sinNombre ? fila?.tipo || 'Movimiento' : m.descripcion);
      return {
        ...m,
        concepto,
        tipo: fila?.tipo || (esPago ? 'Pago de tarjeta' : m.clase),
        origen: fila?.origen,
        destino: fila?.destino,
      };
    }),
  );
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
      const extra = this.ultra() ? this.relacionesDeVista().porRef.get(r.ref) : undefined;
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
  filtrar(estado: string, texto: string) {
    this.filtro.set(estado);
    this.buscar.set(texto);
    this.paginaDeGrafica.set(0);
    this.pagina.set(0);
    if (!this.registros().some((r) => r.ref === this.seleccionado()))
      this.seleccionarDetalle(this.ultra() ? '' : (this.registros()[0]?.ref ?? ''));
  }
  filas = computed(() => this.registros().slice(100 * this.pagina(), 100 * (this.pagina() + 1)));
  readonly deudas = signal<readonly ApiObligation[]>([]);
  readonly existentes = computed<Partial<Record<string, Fila[]>>>(() => {
    if (!this.disponibles().some((m) => m.id === 'manual')) return {};
    const datos = this.store.data();
    const base = (p: { id: string; name: string }) => ({ ref: 'vinculo:' + p.id, name: p.name });
    return {
      obligations:
        this.caps.allows(P.personas.obligaciones.listar) && this.caps.allows(P.personas.ver)
          ? this.deudas()
              .filter((d) => d.description && datos.people.some((p) => p.id === d.counterparty.id))
              .map((d) => ({
                ref: 'vinculo:' + d.id,
                name: d.description,
                currency: d.currency,
                openedOn: d.openedOn,
                direction: d.direction === OBLIGATION_DIRECTION.payable ? 'Payable' : 'Receivable',
                counterpartyRef: 'vinculo:' + d.counterparty.id,
                principal: '0',
              }))
          : [],
      people: this.caps.allows(P.personas.ver) ? datos.people.map(base) : [],
      categories: this.caps.allows(P.cuentas.categorias.listar)
        ? this.store
            .categories()
            .filter((c) => c.isActive)
            .map((c) => ({ ...base(c), type: c.type === 1 ? 'Income' : 'Expense' }))
        : [],
      accounts: this.caps.allows(P.cuentas.ver)
        ? datos.accounts
            .filter((a) => a.type !== 'credit')
            .map((a) => ({ ...base(a), currency: a.currency, kind: a.type[0].toUpperCase() + a.type.slice(1) }))
        : [],
      cards: this.caps.allows(P.cuentas.tarjetas.listar)
        ? datos.accounts
            .filter((a) => a.type === 'credit' && a.limit && a.cutDay && a.dueDay)
            .map((a) => ({
              ...base(a),
              currency: a.currency,
              creditLimit: a.limit,
              statementDay: a.cutDay,
              paymentDueDay: a.dueDay,
              purchaseApr: a.annualRate ?? 0,
            }))
        : [],
    };
  });

  private vincular(doc: Fila): void {
    const incluir = (destino: string, ref: unknown) => {
      if (typeof ref !== 'string' || !ref.startsWith('vinculo:')) return;
      const lista = (doc[destino] ?? []) as Fila[];
      if (lista.some((r) => r['ref'] === ref)) return;
      const registro = this.existentes()[destino]?.find((r) => r['ref'] === ref);
      if (!registro) throw Error('El registro seleccionado ya no está disponible.');
      doc[destino] = [...lista, { ...registro }];
      if (destino === 'obligations') incluir('people', registro['counterpartyRef']);
    };
    for (const [tipo, filas] of Object.entries(doc)) {
      if (!Array.isArray(filas)) continue;
      for (const [k, c] of Object.entries(this.esquema()[tipo]?.items?.properties ?? {})) {
        const destino = c['x-ref'];
        for (const fila of filas) {
          if (destino) incluir(destino, fila[k]);
          if (k === 'shares' && Array.isArray(fila[k]))
            for (const parte of fila[k]) incluir('people', parte?.counterpartyRef);
        }
      }
    }
  }

  private prepararPagos(doc: Fila) {
    const movimientos = (doc['movements'] ?? []) as Fila[];
    const deudas = (doc['obligations'] ?? []) as Fila[];
    for (const [i, m] of movimientos.entries()) {
      if (m['capitalPagado'] == null && m['interesesPagados'] == null) continue;
      const deuda = deudas.find((d) => d['ref'] === m['obligationRef']);
      const capital = String(m['capitalPagado'] ?? '');
      const intereses = String(m['interesesPagados'] ?? '');
      if (!deuda || m['kind'] !== 'LoanRepayment' || ![capital, intereses].every((v) => /^\d+(?:\.\d+)?$/.test(v)))
        throw Error('Indica capital e intereses por separado. Si no hubo intereses escribe 0.');
      if (typeof m['ref'] !== 'string' || !m['ref'].trim()) throw Error('Indica la referencia única del abono.');
      const asiento = {
        ref: 'abono-' + m['ref'],
        type: 'Payment',
        date: m['date'],
        principalDelta: '-' + capital,
        interestDelta: '-' + intereses,
        movementRef: m['ref'],
      };
      const indice = deudas.indexOf(deuda);
      deudas[indice] = { ...deuda, entries: [...((deuda['entries'] ?? []) as Fila[]), asiento] };
      const pago = { ...m, counterpartyRef: deuda['counterpartyRef'] } as Fila;
      delete pago['capitalPagado'];
      delete pago['interesesPagados'];
      movimientos[i] = pago;
    }
  }

  // Las sugerencias de la organización no dependen del permiso de previsualizar el archivo.
  referencias(destino: string): Fila[] {
    if (!this.preview()) return this.existentes()[destino] ?? [];
    const [tipo, sub] = destino.split('.');
    const filas = (this.doc()[tipo] ?? []) as Fila[];
    return sub
      ? filas
          .flatMap((r) => (Array.isArray(r[sub]) ? (r[sub] as Fila[]) : []))
          .filter((r) => !!r && typeof r === 'object')
      : [...filas, ...(this.existentes()[tipo] ?? []).filter((r) => !filas.some((f) => f['ref'] === r['ref']))];
  }
  private readonly busquedas = new WeakMap<Record<string, string>, Record<string, string>>();

  opcionesDeReferencia(destino: string) {
    const repeticiones = new Map<string, number>();
    return this.referencias(destino)
      .filter((r) => typeof r['ref'] === 'string' && r['isActive'] !== false)
      .map((r) => {
        const ref = String(r['ref']);
        const titulo = r['name'] || r['description'] || (ref.startsWith('vinculo:') ? this.nombre(destino) : ref);
        const texto = [titulo, r['alias'], r['currency'], r['lastFour'], r['openedOn']].filter(Boolean).join(' · ');
        const n = (repeticiones.get(texto) ?? 0) + 1;
        repeticiones.set(texto, n);
        return { ref, label: n === 1 ? texto : texto + ' (' + n + ')' };
      });
  }

  protected valorDeReferenciaSeleccionada(k: string, destino: string): string | null {
    const ref = this.fila[k];
    return ref ? (this.opcionesDeReferencia(destino).find((opcion) => opcion.ref === ref)?.label ?? null) : null;
  }

  textoDeReferencia(k: string, destino: string): string {
    const seleccion = this.fila[k];
    if (!seleccion) return this.busquedas.get(this.fila)?.[k] ?? '';
    return this.opcionesDeReferencia(destino).find((o) => o.ref === seleccion)?.label ?? 'Referencia no disponible';
  }

  buscarReferencia(k: string, destino: string, texto: string) {
    const busquedas = this.busquedas.get(this.fila) ?? {};
    busquedas[k] = texto;
    this.busquedas.set(this.fila, busquedas);
    this.fila[k] = this.opcionesDeReferencia(destino).find((o) => o.label === texto)?.ref ?? '';
  }

  referenciasValidas() {
    const requeridos = this.esquema()[this.tipo]?.items?.required ?? [];
    return Object.entries(this.campos()).every(([k, campo]) => {
      const destino = campo['x-ref'];
      if (!destino) return true;
      if (!this.fila[k]) return !requeridos.includes(k) && !this.busquedas.get(this.fila)?.[k];
      return this.opcionesDeReferencia(destino).some((o) => o.ref === this.fila[k]);
    });
  }

  puedeEditar = computed(() => this.preview() && this.disponibles().some((m) => m.id === 'manual'));
  editando = signal<number | null>(null);
  cancelar() {
    this.editando.set(null);
    this.fila = {};
  }
  editar(i: number, confirmado = false) {
    const lote = this.lotes()[i];
    if (!this.puedeEditar() || lote?.modo !== 'manual' || this.ocupado()) return;
    const tipo = this.tipos().find((k) => lote.datos[k]);
    if (!tipo) return;
    if (!confirmado && Object.values(this.fila).some(Boolean)) return this.confirmacion.set(i);
    this.modo = 'manual';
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
    let contenido = Object.keys(campos).join(';') + '\r\n';
    if (formato === 'json') {
      const requeridos = new Set(this.esquema()[coleccion]?.items?.required ?? []);
      const fila: Fila = {};
      for (const [clave, campo] of Object.entries(campos)) {
        if (!requeridos.has(clave) && clave !== 'ref') continue;
        fila[clave] =
          campo.enum?.[0] ??
          (campo.type === 'integer' || campo.type === 'number'
            ? 0
            : campo.type === 'boolean'
              ? false
              : campo.type === 'array'
                ? []
                : campo['x-ref']
                  ? 'referencia-a-reemplazar'
                  : campo.format === 'date'
                    ? '2000-01-01'
                    : clave === 'ref'
                      ? 'mi-registro-01'
                      : '');
      }
      contenido = JSON.stringify({ schemaVersion: 1, [coleccion]: [fila] }, null, 2) + '\n';
    }
    const enlace = document.createElement('a');
    enlace.download = coleccion + '.' + formato;
    enlace.href = URL.createObjectURL(
      new Blob([contenido], {
        type: formato === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8',
      }),
    );
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  }
  protected plantillaGeneral() {
    const lote = { schemaVersion: 1, ...Object.fromEntries(this.tipos().map((tipo) => [tipo, []])) };
    const enlace = document.createElement('a');
    enlace.download = 'plantilla-lote-finanzas.json';
    enlace.href = URL.createObjectURL(
      new Blob([JSON.stringify(lote, null, 2) + '\n'], { type: 'application/json;charset=utf-8' }),
    );
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
  }
  protected readonly cargandoFormato = signal(false);
  constructor() {
    effect(() => {
      if (!this.acceso()) this.limpiar();
    });
    effect((alCambiar) => {
      if (!this.ultra() || !this.preview() || !this.lotes().length || this.editando() !== null) return;
      const doc = this.doc();
      const timer = setTimeout(() => {
        if (this.doc() === doc && !this.plan()) void this.enviar(true);
      }, 250);
      alCambiar(() => clearTimeout(timer));
    });
    if (this.acceso()) void this.iniciar();
  }
  async iniciar() {
    if (this.cargandoFormato()) return;
    this.cargandoFormato.set(true);
    this.mensaje.set('');
    try {
      const s = await firstValueFrom(
        this.api.request<Campo>({ method: 'GET', path: API_ROUTES.meImport + '/schema' }).pipe(
          retry({
            count: 2,
            delay: (error: { status?: number }, intento) => {
              const estado = error?.status;
              const transitorio = estado === 0 || estado === 408 || (estado != null && estado >= 500);
              return transitorio ? timer(400 * intento) : throwError(() => error);
            },
          }),
        ),
      );
      if (!this.acceso() || this.destroy.destroyed) return;
      this.esquema.set(s.properties ?? {});
      if (
        this.caps.allows(P.importacion.manual) &&
        this.caps.allows(P.personas.ver) &&
        this.caps.allows(P.personas.obligaciones.listar)
      ) {
        try {
          const deudas = await firstValueFrom(
            this.api.request<readonly ApiObligation[]>({ method: 'GET', path: API_ROUTES.obligations }),
          );
          if (this.acceso() && !this.destroy.destroyed) this.deudas.set(deudas);
        } catch {
          this.mensaje.set('No se pudieron consultar las deudas existentes.');
        }
      }
    } catch (e) {
      this.mensaje.set(
        (e as { status?: number })?.status === 429
          ? 'Hay demasiadas consultas al formato. Espera un momento antes de reintentar.'
          : 'No se pudo consultar el formato de carga.',
      );
    } finally {
      this.cargandoFormato.set(false);
    }
  }
  limpiar() {
    this.cancelar();
    this.actualizar([]);
    this.texto = '';
    this.fila = {};
  }
  actualizar(lotes: Lote[]) {
    const doc = lotes.length ? unir(lotes, this.tipos()) : {};
    if (lotes.some((l) => l.modo === 'manual')) {
      this.vincular(doc);
      this.prepararPagos(doc);
    }
    this.plan.set(null);
    this.moneda.set('');
    this.coleccion.set('');
    this.persona.set('');
    this.pagina.set(0);
    this.filtro.set('');
    this.seleccionado.set('');
    this.paginaDeGrafica.set(0);
    this.lotes.set(lotes);
    this.doc.set(doc);
    this.confirmacion.set(null);
    this.mensaje.set('');
  }
  agregar(modo: Modo, datos: Fila) {
    if (!this.disponibles().some((m) => m.id === modo)) return;
    this.actualizar([...this.lotes(), { modo, datos }]);
  }
  async archivo(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.ocupado.set(true);
    try {
      if (!/\.(json|csv|tsv)$/i.test(file.name))
        throw Error(
          'Formato no admitido. Sube un archivo JSON, CSV o TSV. Para Excel, guarda la hoja como CSV o TSV, o copia y pega sus celdas.',
        );
      if (file.size > 10485760) throw Error('El archivo supera 10 MB.');
      const texto = await leerTextoDeArchivo(file);
      if (!texto.trim()) throw Error('El archivo está vacío.');
      this.agregar('archivo', this.leerEntrada(texto));
    } catch (e) {
      this.error(e);
    } finally {
      this.ocupado.set(false);
    }
  }
  error(e: unknown) {
    this.mensaje.set(
      e instanceof SyntaxError ? 'Revisa la sintaxis JSON.' : e instanceof Error ? e.message : 'Datos inválidos',
    );
  }
  agregarEntrada() {
    try {
      if (this.modo === 'manual') {
        if (!this.referenciasValidas()) throw Error('Selecciona una referencia disponible.');
        const fila = Object.fromEntries(
          Object.entries(this.fila)
            .filter(([k, v]) => v?.trim() && Object.hasOwn(this.campos(), k))
            .map(([k, v]) => [k, valor(v.trim(), this.campos()[k])]),
        );
        if ('capitalPagado' in this.campos() && (!fila['capitalPagado'] || !fila['interesesPagados']))
          throw Error('Indica capital e intereses. Usa 0 cuando corresponda.');
        const datos = { schemaVersion: 1, [this.tipo]: [fila] };
        const i = this.editando();
        if (i === null) this.agregar('manual', datos);
        else if (this.puedeEditar())
          this.actualizar(this.lotes().map((l, j) => (i === j ? { modo: 'manual', datos } : l)));
        this.cancelar();
      } else if (this.modo === 'pegar') {
        this.agregar('pegar', this.leerEntrada(this.texto));
        this.texto = '';
      }
    } catch (e) {
      this.error(e);
    }
  }
  async enviar(ver: boolean, confirmado = false) {
    if (
      !this.acceso() ||
      this.ocupado() ||
      this.editando() !== null ||
      !this.lotes().length ||
      this.lotes().some((l) => !this.disponibles().some((m) => m.id === l.modo))
    )
      return;
    if (ver ? !this.preview() : this.preview() && (!this.planConfirmable() || this.loteYaGuardadoSinCambios())) return;
    const modalidad = [...new Set(this.lotes().map((l) => l.modo))].join(',');
    const request = { method: 'POST' as const, body: this.doc(), params: { modalidad } };
    const documento = JSON.stringify(request);
    if (!ver && this.preview() && documento !== this.documentoValidado) {
      this.plan.set(null);
      this.mensaje.set('La carga cambió. Vuelve a previsualizar antes de confirmar.');
      return;
    }
    if (!ver && !confirmado) return this.confirmacion.set('aplicar');
    this.ocupado.set(true);
    this.mensaje.set('');
    this.plan.set(null);
    try {
      if (ver) {
        const plan = await firstValueFrom(
          this.api.request<Plan>({ ...request, path: API_ROUTES.meImport + '/preview' }),
        );
        if (this.preview() && !this.destroy.destroyed && this.doc() === request.body) {
          this.documentoValidado = documento;
          this.moneda.set('');
          this.coleccion.set('');
          this.persona.set('');
          this.buscar.set('');
          this.filtro.set('');
          this.pagina.set(0);
          this.plan.set(plan);
          const prioritaria = this.ultra()
            ? plan.grafo.nodos.find(
                (n) => n.tipo === 'account' && plan.grafo.enlaces.some((e) => e.desde === n.ref || e.hacia === n.ref),
              )
            : undefined;
          this.seleccionado.set(prioritaria?.ref ?? plan.grafo.nodos[0]?.ref ?? '');
        }
      } else {
        const r = await firstValueFrom(
          this.api.request<{
            hashDelArchivo?: string;
            destinos?: { coleccion: string; ref: string; id: string; estado: string }[];
            creados: number;
            enlazados: number;
            omitidos: number;
          }>({
            ...request,
            path: API_ROUTES.meImport,
          }),
        );
        if (!this.acceso()) return;
        this.limpiar();
        this.resultado.set(
          'Carga completada · ' +
            r.creados +
            ' creados · ' +
            r.enlazados +
            ' vinculados · ' +
            r.omitidos +
            ' omitidos' +
            (r.hashDelArchivo ? ' · Huella del archivo: ' + r.hashDelArchivo : ''),
        );
        const texto =
          this.preview() && r.destinos?.length
            ? '\n\nDestinos identificados\n' + JSON.stringify(r.destinos, null, 2)
            : '';
        this.destinos.set(texto);
        try {
          sessionStorage.removeItem(this.claveRecibo + '.destinos');
          sessionStorage.setItem(this.claveRecibo, this.resultado());
          if (texto)
            sessionStorage.setItem(
              this.claveRecibo + '.destinos',
              JSON.stringify({ resumen: this.resultado(), texto }),
            );
        } catch {
          /* El comprobante sigue disponible en pantalla. */
        }
        void this.boot.initialize();
      }
    } catch (e) {
      this.mensaje.set(
        (e as { status?: number }).status === 403
          ? 'Faltan permisos para la operación o los registros.'
          : 'No se pudo verificar la carga. Revisa los datos y la conexión antes de reintentar.',
      );
    } finally {
      this.ocupado.set(false);
    }
  }
}
