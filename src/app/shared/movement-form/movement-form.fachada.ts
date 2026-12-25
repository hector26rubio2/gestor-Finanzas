import type { ParteDeCompra } from '@core/state/operacion/intencion';
import type { CodigoDeError } from '@core/state/operacion/operar';
import {
  Injectable,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo/permissions';
import { CAPABILITIES, CapabilitiesProvider, AppStore, FEATURES } from '@core/state/store';
import { LOAN_PRODUCT } from '@core/api/obligations.api';
import { MovementCommands, type CondicionesDeCredito } from '@core/state/movement-commands';
import { UiOption } from '@ui/select/select';
import { ErroresDeFormulario } from '@ui/field';
import type { SegmentedOption } from '@ui/segmented';
import { DEUDAS_DEL_FORMULARIO, type DeudaVinculable, type DeudasDelFormulario } from './deudas-del-formulario';
import { MovementFieldVisibility, MovementVisibilityBuilder } from './movement-visibility-builder';
import { erroresPorCampo } from '@core/http/api-http-client';
import { AsyncActionService } from '@core/utils/async-action.service';
import { baseCurrency, currencyCatalog, opcionesDeMoneda } from '@core/utils/money';
import { Movement } from '@core/modelo/view-model';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { FinanceApiClient } from '@core/api/api-client';
import { MovementKind as ClaseDeApi } from '@core/utils/movement-kinds';
import { firstValueFrom } from 'rxjs';
import { trayectoDeInversion } from '@core/modelo/trayecto-de-inversion';
import { intencionDelFormulario } from './intencion-del-formulario';
import { masOpcionesAbiertas } from './mas-opciones';
import { tipoInicial } from './tipo-inicial';

const MOVEMENT_KINDS = ['', 'income', 'expense', 'payment'] as const;
const MOVEMENT_OPERATION_TYPES = [
  'normal',
  'transfer',
  'advance',
  'loan',
  'credit',
  'received',
  'borrowedCard',
] as const;

export type MovementKind = (typeof MOVEMENT_KINDS)[number];
export type MovementOperationType = (typeof MOVEMENT_OPERATION_TYPES)[number];
export type MovementEffectiveKind = MovementKind | 'transfer' | 'advance';

export type MovementFormModel = {
  [clave: string]: unknown;
  kind: MovementKind;
  operationType: MovementOperationType;
  date: string;
  time?: string;
  description: string;
  accountId: string;
  targetId: string;
  category: string;
  person: string;
  partes?: ParteDeCompra[];
  counterpartyId: string;
  borrowedCardName: string;
  amount: number;
  id?: string;
  notificationId?: string;
  ownership: Movement['ownership'];
  recurring: string;
  recurrence: Movement['recurrence'];
  installmentCurrent: number;
  installmentTotal: number;
  installmentRate?: number;
  cardBucket?: number;
  loanProduct: NonNullable<Movement['loanProduct']>;
  monthlyRate?: number;
  lateMonthlyRate?: number | null;
  termMonths?: number;
  cardMode: 'purchase' | 'cashAdvance';
  originalCurrency: Movement['originalCurrency'];
  originalAmount: number;
  exchangeRate: number | null;
  exchangeRateExact?: string;
  exchangeRatePrefilled?: boolean;
  exchangeRateDate?: string;
  conversionDestino?: Record<string, unknown>;
};

const isMovementKind = (value: string): value is MovementKind => MOVEMENT_KINDS.some((kind) => kind === value);

const isMovementOperationType = (value: string): value is MovementOperationType =>
  MOVEMENT_OPERATION_TYPES.some((operationType) => operationType === value);

const CAMPOS_DE_LA_API: Readonly<Record<string, string>> = {
  'amount.amount': 'amount',
  'amount.original.amount': 'originalAmount',
  monthlyRate: 'monthlyRate',
  termMonths: 'termMonths',
  'links.account': 'accountId',
  'links.card': 'accountId',
  'links.category': 'category',
  'links.counterparty': 'counterpartyId',
  'destinationAmount.amount': 'destinationAmount',
  destinationRate: 'destinationRate',
  sourceAccount: 'accountId',
  destinationAccount: 'targetId',
  account: 'accountId',
  card: 'targetId',
  rate: 'exchangeRate',
  installments: 'installmentTotal',
  apr: 'installmentRate',
};

const CAMPO_DE_ERROR_LOCAL: Readonly<Partial<Record<CodigoDeError, string>>> = {
  monto_invalido: 'amount',
  monto_en_dolares_invalido: 'originalAmount',
  fecha_futura: 'date',
  recurrencia_no_disponible: 'recurrence',
  cuenta_invalida: 'accountId',
  destino_invalido: 'targetId',
  contraparte_requerida: 'counterpartyId',
  tasa_de_cambio_invalida: 'exchangeRate',
  operacion_moneda_incompatible: 'targetId',
  operacion_destino_monto: 'destinationAmount',
  operacion_destino_tasa: 'destinationRate',
  operacion_conversion_no_cuadra: 'destinationAmount',
  tasa_requerida: 'monthlyRate',
  plazo_requerido: 'termMonths',
};

const PRODUCTOS_POR_CODIGO: Readonly<Record<number, MovementFormModel['loanProduct'] | undefined>> = {
  [LOAN_PRODUCT.personal]: 'personal',
  [LOAN_PRODUCT.mortgage]: 'mortgage',
  [LOAN_PRODUCT.vehicle]: 'vehicle',
  [LOAN_PRODUCT.education]: 'education',
  [LOAN_PRODUCT.other]: 'other',
};

const OPERACIONES_DE_GASTO: readonly MovementOperationType[] = [
  'normal',
  'transfer',
  'advance',
  'loan',
  'borrowedCard',
];
const OPERACIONES_DE_INGRESO: readonly MovementOperationType[] = ['normal', 'received', 'loan', 'credit'];

@Injectable()
export class MovementFormFachada {
  private readonly store = inject(AppStore);
  private readonly movementCommands = inject(MovementCommands);
  private readonly capabilities: CapabilitiesProvider = inject(CAPABILITIES);
  private readonly features = inject(FEATURES);
  readonly i18n = inject(I18nService);
  readonly error = signal('');
  readonly buscandoPar = signal(false);
  readonly errores = inject(ErroresDeFormulario);
  private readonly errorRepetidoEnCampo = computed(
    () => !!this.error() && Object.values(this.errores.porCampo()).includes(this.error()),
  );
  readonly errorResumen = computed(() =>
    this.errorRepetidoEnCampo() ? this.i18n.t('form.movement.error.reviewFields') : this.error(),
  );
  readonly anunciarErrorResumen = computed(() => !this.errorRepetidoEnCampo());
  private readonly injector = inject(Injector);
  readonly actions = inject(AsyncActionService);
  readonly saveActionKey = 'movement:save';
  private deudas?: DeudasDelFormulario;
  private readonly destruccion = inject(DestroyRef);
  readonly obligacionVinculada = signal<string | undefined>(undefined);
  readonly deudaVinculada = computed(() => {
    const id = this.obligacionVinculada();
    return id ? (this.deudas?.deudas() ?? []).find((deuda) => deuda.id === id) : undefined;
  });
  readonly condicionesDeSoloLectura = computed(
    () => !!this.model['id'] && !!this.obligacionVinculada() && !this.capabilities.allows(P.movimientos.crear),
  );
  readonly trayectoDeInversion = computed(() => {
    const m = this.store.form()?.movement;
    if (!m?.movimientoDeInversion) return null;
    return trayectoDeInversion(
      m,
      this.store.account(m.accountId)?.name ?? m.accountName,
      this.store.data().investments.find((i) => i.id === m.movimientoDeInversion?.id)?.name,
    );
  });
  readonly masAbierto = signal(false);

  readonly types = computed<readonly SegmentedOption[]>(() =>
    [
      {
        value: 'expense',
        label: this.i18n.t('form.movement.type.expense'),
        icon: 'trendDown' as const,
        permiso: P.movimientos.crear,
      },
      {
        value: 'income',
        label: this.i18n.t('form.movement.type.income'),
        icon: 'trendUp' as const,
        permiso: P.movimientos.crear,
      },
    ].filter((t) => this.capabilities.allows(t.permiso)),
  );

  model: MovementFormModel;

  readonly title = computed(() =>
    this.store.form()?.notificationId
      ? this.i18n.t('form.movement.title.review')
      : this.store.form()?.movement?.id
        ? this.i18n.t('form.movement.title.edit')
        : this.i18n.t('form.movement.title.create'),
  );

  cerrar(): void {
    this.store.form.set(null);
  }

  cerrarConEscape(evento: Event): void {
    if (evento.defaultPrevented || !(evento.currentTarget instanceof HTMLFormElement)) return;
    // Un selector o alta abierta conserva el Escape para cerrar solo su propio menú.
    if (evento.currentTarget.querySelector('[aria-haspopup][aria-expanded="true"]')) return;
    evento.preventDefault();
    evento.stopPropagation();
    this.cerrar();
  }

  readonly enfocarMontoInicial: boolean;

  constructor() {
    const context = this.store.form()!;
    const m = context.movement;
    this.enfocarMontoInicial = !m && !context.kind && !context.operationType;
    const kindInicial = tipoInicial(context.kind, !!m);
    this.model = {
      kind: isMovementKind(kindInicial) ? kindInicial : '',
      date: m?.date ?? this.store.hoy(),
      time: m?.hora ?? '',
      accountId: context.accountId ?? m?.accountId ?? this.cuentaPredeterminada(kindInicial, context.operationType),
      targetId: context.targetId ?? '',
      description: m?.description ?? context.ejecucionPlan?.nombre ?? '',
      amount: Math.abs(m?.amount ?? context.importeSugerido ?? 0),
      category: m?.category ?? context.ejecucionPlan?.categoria ?? '',
      person: m?.person ?? '',
      counterpartyId: context.counterpartyId ?? '',
      borrowedCardName: '',
      id: m?.id,
      notificationId: context.notificationId,
      ownership: m?.ownership ?? 'own',
      recurring: String(m?.recurring ?? false),
      recurrence: m?.recurrence ?? 'monthly',
      installmentCurrent: m?.installmentCurrent ?? 1,
      installmentTotal: m?.installmentTotal ?? 1,
      cardBucket: m?.cardBucket ?? context.cardBucket,
      loanProduct: m?.loanProduct ?? 'personal',
      cardMode: 'purchase',
      operationType: m ? operacionDe(m) : operacionPedida(context.operationType, context.kind),
      originalCurrency: m?.originalCurrency ?? baseCurrency(),
      originalAmount: m?.originalAmount ?? 0,
      conversionDestino: { originalAmount: 0, exchangeRate: null },
      ...tasaGuardada(m),
    };
    this.masAbierto.set(masOpcionesAbiertas(this.model, {}));
    if (m?.obligationId) this.cargarCondiciones(m.obligationId);
    if (m?.id && esPataDeUnPar(m)) this.abrirComoPar(m);
    effect(() => {
      if (masOpcionesAbiertas({}, this.errores.porCampo())) this.masAbierto.set(true);
    });
  }

  private abrirComoPar(pata: Movement): void {
    const esLaOtraPata = (otro: Movement) => otro.id !== pata.id && otro.operacionId === pata.operacionId;
    const cargada = pata.operacionId ? this.store.movimientosConocidos().find(esLaOtraPata) : undefined;
    this.mostrarPar(pata, cargada);
    if (cargada || !pata.operacionId) return;
    this.buscandoPar.set(true);
    void this.buscarPatas(pata).then((patas) => {
      this.mostrarPar(pata, patas.find(esLaOtraPata));
      this.buscandoPar.set(false);
    });
  }

  private mostrarPar(pata: Movement, otra: Movement | undefined): void {
    const patas = [pata, otra].filter((movimiento) => movimiento !== undefined);
    const salida = patas.find((movimiento) => movimiento.amount < 0);
    const entrada = patas.find((movimiento) => movimiento.amount > 0);
    this.model.kind = 'expense';
    this.model.accountId = salida?.accountId ?? '';
    this.model.targetId = entrada?.accountId ?? '';
    if (salida) {
      this.store.recordarMovimientos([salida]);
      this.model.id = salida.id;
    }
  }

  private async buscarPatas(pata: Movement): Promise<Movement[]> {
    const kinds =
      pata.movementSubtype === 'advance'
        ? [ClaseDeApi.cardCashAdvance]
        : [ClaseDeApi.transferOut, ClaseDeApi.transferIn];
    try {
      const pagina = await firstValueFrom(
        this.injector.get(FinanceApiClient).movements({
          page: 1,
          pageSize: 100,
          filter: { kinds, range: { start: pata.date, end: pata.date } },
        }),
      );
      return pagina.items.map((fila) => toMovement(this.i18n, this.store.kindCatalog(), fila));
    } catch {
      return [];
    }
  }

  private cargarCondiciones(obligacion: string): void {
    const people = this.injector.get(DEUDAS_DEL_FORMULARIO);
    this.deudas = people;
    this.obligacionVinculada.set(obligacion);
    people.solicitar(this.destruccion);
    this.destruccion.onDestroy(() => people.soltar(this.destruccion));
    effect(
      () => {
        const deuda = this.deudaVinculada();
        if (!deuda) return;
        untracked(() => this.aplicarCondiciones(deuda));
      },
      { injector: this.injector },
    );
  }

  private aplicarCondiciones(deuda: DeudaVinculable): void {
    const producto = PRODUCTOS_POR_CODIGO[deuda.producto ?? 0];
    if (producto) {
      this.model.loanProduct = producto;
      this.model.operationType = 'credit';
    }
    if (deuda.tasaMensual !== null) this.model.monthlyRate = deuda.tasaMensual;
    this.model.lateMonthlyRate = deuda.tasaMoraMensualPropia ?? null;
    if (deuda.totalCuotas) this.model.termMonths = deuda.totalCuotas;
    if (deuda.cuotaActual) this.model.installmentCurrent = deuda.cuotaActual;
  }

  alAlternarMasOpciones(evento: Event): void {
    if (evento.target instanceof HTMLDetailsElement) this.masAbierto.set(evento.target.open);
  }

  private permitida(operacion: MovementOperationType): boolean {
    switch (operacion) {
      case 'transfer':
        return this.capabilities.allows(P.movimientos.transferencias.crear);
      case 'advance':
        return this.capabilities.allows(P.movimientos.avances.crear) && this.features.enabled('movements.cashAdvance');
      case 'loan':
        return (
          this.capabilities.allows(P.movimientos.prestamos.crear) &&
          this.capabilities.allows(this.model.kind === 'income' ? P.personas.deudas.crear : P.personas.prestamos.crear)
        );
      case 'credit':
        return this.capabilities.allows(P.movimientos.creditos.crear);
      case 'borrowedCard':
        return (
          this.capabilities.allows(P.movimientos.prestamos.crear) && this.capabilities.allows(P.personas.deudas.crear)
        );
      default:
        return true;
    }
  }

  operationTypeOptions(): readonly UiOption[] {
    const kind = this.model.kind;
    const lista = kind === 'income' ? OPERACIONES_DE_INGRESO : OPERACIONES_DE_GASTO;
    return lista
      .filter((operacion) => this.permitida(operacion))
      .map((operacion) => ({
        value: operacion,
        label: this.i18n.t(`form.movement.operationType.${kind}.${operacion}`),
      }));
  }

  operationHint(): string {
    return this.i18n.t(`form.movement.operationHint.${this.model.kind}.${this.model.operationType}`);
  }

  effectiveKind(): MovementEffectiveKind {
    const operationType = this.model.operationType;
    return operationType === 'transfer' || operationType === 'advance' ? operationType : this.model.kind;
  }

  setKind(value: string) {
    if (!isMovementKind(value)) return;
    if (this.model.kind !== value) {
      this.model.category = '';
      this.model.partes = undefined;
    }
    this.model.kind = value;
    const disponibles = value === 'income' ? OPERACIONES_DE_INGRESO : OPERACIONES_DE_GASTO;
    if (!disponibles.includes(this.model.operationType)) this.setOperationType('normal');
    this.store.form.update((v) => (v ? { ...v, kind: value } : v));
  }

  setOperationType(value: string) {
    if (!isMovementOperationType(value)) return;
    this.model.operationType = value;
    if (value !== 'normal') this.model.partes = undefined;
    if (value !== 'transfer' && value !== 'advance') this.model.targetId = '';
    if (value !== 'normal') this.model.recurring = 'false';
    if (value !== 'normal') this.model.person = '';
    if (value === 'normal' || value === 'transfer' || value === 'advance') this.model.counterpartyId = '';
    if (!this.cuentaAdmitida(this.store.account(this.model.accountId)?.type)) this.model.accountId = '';
  }

  private cuentaPredeterminada(kind: string, operacion: string | undefined): string {
    const { accounts, movements } = this.store.data();
    const porDefecto = accounts.find((cuenta) => cuenta.isDefault);
    if (porDefecto) return porDefecto.id;
    const admiteTarjeta = kind === 'expense' && (!operacion || operacion === 'normal' || operacion === 'loan');
    const admitidas = accounts.filter((cuenta) =>
      operacion === 'advance' ? cuenta.type === 'credit' : cuenta.type !== 'credit' || admiteTarjeta,
    );
    const ids = new Set(admitidas.map((cuenta) => cuenta.id));
    const momento = (movimiento: Movement) => movimiento.registradoEl ?? movimiento.date;
    const ultimo = movements
      .filter((movimiento) => !movimiento.anulado && ids.has(movimiento.accountId))
      .reduce<Movement | undefined>(
        (reciente, movimiento) => (!reciente || momento(movimiento) > momento(reciente) ? movimiento : reciente),
        undefined,
      );
    return ultimo?.accountId ?? (admitidas.find((cuenta) => cuenta.type !== 'credit') ?? admitidas[0])?.id ?? '';
  }

  private cuentaAdmitida(tipo: string | undefined): boolean {
    if (!tipo) return true;
    const operacion = this.model.operationType;
    if (operacion === 'advance') return tipo === 'credit';
    if (tipo !== 'credit') return true;
    return this.model.kind === 'expense' && (operacion === 'normal' || operacion === 'loan');
  }

  visibility(): MovementFieldVisibility {
    const account = this.store.account(this.model.accountId);
    return new MovementVisibilityBuilder(
      this.model.kind,
      account,
      !!this.model.id,
      this.model.operationType,
      this.monedaDeOperacion(),
      this.store.baseCurrency(),
    )
      .withAll()
      .build();
  }

  monedasDeCompra(): readonly UiOption[] {
    const origen = this.store.account(this.model.accountId);
    if (['loan', 'credit', 'borrowedCard'].includes(this.model.operationType) && !origen?.dualCurrency)
      return currencyCatalog().map((moneda) => ({ value: moneda.code, label: moneda.code }));
    return opcionesDeMoneda((clave) => this.i18n.t(clave));
  }
  esPar(): boolean {
    return ['transfer', 'advance'].includes(this.model.operationType);
  }
  monedaDestino(): string | undefined {
    return this.esPar() ? this.store.account(this.model.targetId)?.currency : undefined;
  }
  conversionCruzada(): boolean {
    const destino = this.monedaDestino();
    return !!destino && !!this.model.accountId && destino !== this.monedaDeOperacion();
  }

  monedaDeCompra(): string {
    const cuenta = this.store.account(this.model.accountId);
    if (cuenta && !cuenta.dualCurrency) return cuenta.currency === 'USD' ? 'USD' : baseCurrency();
    return this.model.originalCurrency === 'USD' ? 'USD' : baseCurrency();
  }

  monedaDeOperacion(): string {
    const origen = this.store.account(this.model.accountId);
    if (this.model.operationType === 'transfer') return origen?.currency ?? this.store.baseCurrency();
    if (this.model.operationType === 'advance') {
      if (origen?.dualCurrency && ['COP', 'USD'].includes(this.model.originalCurrency ?? ''))
        return this.model.originalCurrency!;
      return origen?.currency ?? this.store.baseCurrency();
    }
    if (this.model.operationType === 'borrowedCard') return this.model.originalCurrency ?? this.store.baseCurrency();
    if (['loan', 'credit'].includes(this.model.operationType)) {
      if (origen?.dualCurrency || origen?.currency === this.store.baseCurrency())
        return this.model.originalCurrency ?? this.store.baseCurrency();
      return origen?.currency ?? this.store.baseCurrency();
    }
    return this.monedaDeCompra();
  }

  elegirMonedaDeCompra(moneda: string): void {
    if (this.model.originalCurrency !== moneda) {
      this.model.exchangeRate = null;
      this.model.exchangeRateExact = undefined;
      this.model.originalAmount = 0;
      this.model.amount = 0;
    }
    this.model.originalCurrency = moneda;
  }

  private enfocarError(formulario: HTMLFormElement | undefined): void {
    if (!formulario) return;
    afterNextRender(
      () => {
        const enfocables =
          'input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [tabindex]';
        for (const invalido of formulario.querySelectorAll<HTMLElement>('[aria-invalid="true"]')) {
          const control = invalido.matches(enfocables)
            ? invalido
            : (invalido.querySelector<HTMLElement>('[aria-checked="true"]:not(:disabled)') ??
              invalido.querySelector<HTMLElement>(enfocables));
          if (!control?.getClientRects().length) continue;
          control.focus();
          if (control.ownerDocument.activeElement === control) return;
        }
        formulario.querySelector<HTMLElement>('[data-slot=error-del-movimiento]')?.focus();
      },
      { injector: this.injector },
    );
  }

  alEditar(evento: Event): void {
    const campo = evento.target instanceof HTMLElement ? evento.target.getAttribute('name') : null;
    if (!campo) return;
    this.errores.limpiar(campo);
    if (Object.keys(this.errores.porCampo()).length === 0) this.error.set('');
  }

  private condicionesNuevas(): CondicionesDeCredito | null {
    const deuda = this.deudaVinculada();
    if (!deuda || !this.model.id || this.condicionesDeSoloLectura()) return null;
    const tasa = this.model.monthlyRate;
    const moraPropia = this.model.lateMonthlyRate ?? null;
    const cambioDeMora = moraPropia !== (deuda.tasaMoraMensualPropia ?? null);
    const plazo = Number(this.model.termMonths);
    const nuevas: CondicionesDeCredito = {
      producto: this.model.loanProduct,
      tasaMensual: tasa === undefined || tasa === null || !Number.isFinite(Number(tasa)) ? null : Number(tasa),
      plazoMeses: plazo > 0 ? Math.round(plazo) : null,
      ...(cambioDeMora ? { tasaMoraMensual: moraPropia } : {}),
    };
    const iguales =
      !cambioDeMora &&
      PRODUCTOS_POR_CODIGO[deuda.producto ?? 0] === nuevas.producto &&
      (deuda.tasaMensual ?? null) === nuevas.tasaMensual &&
      (deuda.totalCuotas ?? null) === nuevas.plazoMeses;
    return iguales ? null : nuevas;
  }

  private async guardarSoloCondiciones(condiciones: CondicionesDeCredito): Promise<void> {
    await this.actions.run(
      this.saveActionKey,
      async () => {
        await this.movementCommands.actualizarCondiciones(this.obligacionVinculada()!, condiciones);
        this.cerrar();
      },
      {
        loading: this.i18n.t('form.movement.toast.loading'),
        success: this.i18n.t('form.movement.toast.success'),
        error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
      },
    );
  }

  async submit(evento?: Event) {
    const formulario = evento?.target instanceof HTMLFormElement ? evento.target : undefined;
    try {
      this.error.set('');
      this.errores.definir({});
      const condiciones = this.condicionesNuevas();
      const original = this.model.id ? this.store.movimiento(this.model.id) : undefined;
      if (condiciones && original?.loanRole) return await this.guardarSoloCondiciones(condiciones);
      if (!this.visibility().showInstallments) this.model.partes = undefined;
      const intencion = intencionDelFormulario(this.model, {
        moneda: this.monedaDeOperacion(),
        monedaDestino: this.monedaDestino(),
        monedaBase: this.store.baseCurrency(),
        personaPorNombre: (nombre) => this.store.data().people.find((persona) => persona.name === nombre),
        movimiento: (id) => this.store.movimiento(id),
      });
      let campo: string | undefined;
      const invalido = this.movementCommands.validar(intencion, (codigo) => (campo = CAMPO_DE_ERROR_LOCAL[codigo]));
      if (invalido) {
        if (campo) this.errores.definir({ [campo]: invalido });
        this.error.set(invalido);
        this.enfocarError(formulario);
        return;
      }
      const guardar = async () => {
        if (condiciones) await this.movementCommands.actualizarCondiciones(this.obligacionVinculada()!, condiciones);
        return this.movementCommands.asentar(intencion, this.store.form()?.ejecucionPlan);
      };
      await this.actions.run(this.saveActionKey, guardar, {
        loading: this.i18n.t('form.movement.toast.loading'),
        success: (destino) => this.i18n.t(destino === 'servidor' ? 'form.movement.toast.success' : 'pwa.queue.saved'),
        error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
      });
    } catch (e) {
      const deLaApi = erroresPorCampo(
        e,
        this.visibility().showCurrency ? { ...CAMPOS_DE_LA_API, 'amount.amount': 'originalAmount' } : CAMPOS_DE_LA_API,
      );
      if (Object.keys(deLaApi).length > 0) {
        this.errores.definir(deLaApi);
        this.error.set(this.i18n.t('form.movement.error.reviewFields'));
      } else {
        this.error.set(e instanceof Error ? e.message : this.i18n.t('form.movement.error.saveFailed'));
      }
      this.enfocarError(formulario);
    }
  }
}

function tasaGuardada(movimiento: Movement | undefined): Pick<MovementFormModel, 'exchangeRate' | 'exchangeRateExact'> {
  if (movimiento?.originalCurrency !== 'USD' || !movimiento.exchangeRate) return { exchangeRate: null };
  return { exchangeRate: movimiento.exchangeRate, exchangeRateExact: movimiento.exchangeRateExact };
}

function operacionPedida(pedida: string | undefined, kind: string): MovementOperationType {
  if (!pedida || !isMovementOperationType(pedida)) return 'normal';
  const disponibles = kind === 'income' ? OPERACIONES_DE_INGRESO : OPERACIONES_DE_GASTO;
  return disponibles.includes(pedida) ? pedida : 'normal';
}

function esPataDeUnPar(movimiento: Movement): boolean {
  return movimiento.movementSubtype === 'transfer' || movimiento.movementSubtype === 'advance';
}

function operacionDe(movimiento: Movement | undefined): MovementOperationType {
  if (movimiento?.movementSubtype === 'transfer') return 'transfer';
  if (movimiento?.movementSubtype === 'advance') return 'advance';
  if (movimiento?.loanProduct && movimiento.loanRole) return 'credit';
  if (movimiento?.loanRole) return 'loan';
  return 'normal';
}
