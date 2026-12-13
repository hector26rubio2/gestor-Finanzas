import { IconComponent } from '@ui/icon/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  forwardRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '@core/i18n';
import { P } from '@core/session/permissions';
import { CAPABILITIES, CapabilitiesProvider, AppStore, FEATURES } from '@core/state/store';
import { PeopleStore, type DeudaConPersona } from '@features/people';
import { LOAN_PRODUCT } from '@core/api/obligations.api';
import { MovementCommands, type CondicionesDeCredito } from '@core/state/movement-commands';
import { FinAcciones, OverlayComponent } from '@ui/overlay';
import { Pantalla } from '@ui/pantalla';
import { MovementCategoryFieldComponent } from './category-field/category-field';
import { MovementCoreFieldsComponent } from './core-fields/core-fields';
import { MovementCurrencyFieldsComponent } from './currency-fields/currency-fields';
import { MovementInstallmentFieldsComponent } from './installment-fields/installment-fields';
import { SegmentedComponent, SegmentedOption } from '@ui/segmented';
import { MovementRecurrenceFieldsComponent } from './recurrence-fields/recurrence-fields';
import { MovementAttributionFieldComponent } from './attribution-field/attribution-field';
import { MovementCounterpartyFieldComponent } from './counterparty-field/counterparty-field';
import { MovementFinancingFieldsComponent } from './financing-fields/financing-fields';
import { MovementFieldVisibility, MovementVisibilityBuilder } from './movement-visibility-builder';
import { UiOption, UiSelectComponent } from '@ui/select/select';
import { ErroresDeFormulario, FieldComponent } from '@ui/field';
import { erroresPorCampo } from '@core/http/api-http-client';
import { AsyncActionService } from '@core/utils/async-action.service';
import { baseCurrency, opcionesDeMoneda } from '@core/utils/money';
import { Movement } from '@core/state/view-model';
import { intencionDelFormulario } from './intencion-del-formulario';
import { masOpcionesAbiertas } from './mas-opciones';
import { tipoInicial } from './tipo-inicial';
import { FORMULARIO_DE_MOVIMIENTO } from './dispositivos/tableta/formulario-de-movimiento.token';
import { MovementFormTabletaComponent } from './dispositivos/tableta/movement-form-tableta';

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
  termMonths?: number;
  cardMode: 'purchase' | 'cashAdvance';
  originalCurrency: Movement['originalCurrency'];
  originalAmount: number;
  exchangeRate: number | null;
  exchangeRateExact?: string;
  exchangeRatePrefilled?: boolean;
};

const isMovementKind = (value: string): value is MovementKind => MOVEMENT_KINDS.some((kind) => kind === value);

const isMovementOperationType = (value: string): value is MovementOperationType =>
  MOVEMENT_OPERATION_TYPES.some((operationType) => operationType === value);

const CAMPOS_DE_LA_API: Readonly<Record<string, string>> = {
  'amount.amount': 'amount',
  'amount.original.amount': 'originalAmount',
  'links.account': 'accountId',
  'links.card': 'accountId',
  'links.category': 'category',
  'links.counterparty': 'counterpartyId',
  sourceAccount: 'accountId',
  destinationAccount: 'targetId',
  account: 'accountId',
  card: 'targetId',
  rate: 'exchangeRate',
  installments: 'installmentTotal',
  apr: 'installmentRate',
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

@Component({
  selector: 'fin-movement-form',
  imports: [
    IconComponent,
    HlmButton,
    HlmInput,
    FormsModule,
    OverlayComponent,
    FinAcciones,
    SegmentedComponent,
    MovementCoreFieldsComponent,
    MovementCategoryFieldComponent,
    MovementCurrencyFieldsComponent,
    MovementInstallmentFieldsComponent,
    MovementRecurrenceFieldsComponent,
    MovementAttributionFieldComponent,
    MovementCounterpartyFieldComponent,
    MovementFinancingFieldsComponent,
    UiSelectComponent,
    FieldComponent,
    MovementFormTabletaComponent,
  ],
  templateUrl: './movement-form.html',
  providers: [
    ErroresDeFormulario,
    { provide: FORMULARIO_DE_MOVIMIENTO, useExisting: forwardRef(() => MovementFormComponent) },
  ],
})
export class MovementFormComponent {
  readonly store = inject(AppStore);
  private readonly movementCommands = inject(MovementCommands);
  private readonly capabilities: CapabilitiesProvider = inject(CAPABILITIES);
  private readonly features = inject(FEATURES);
  readonly i18n = inject(I18nService);
  readonly error = signal('');
  readonly errores = inject(ErroresDeFormulario);
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  readonly actions = inject(AsyncActionService);
  readonly saveActionKey = 'movement:save';
  private readonly pantalla = inject(Pantalla);
  readonly compacto = computed(() => ['movil', 'tableta'].includes(this.pantalla.dispositivo()));
  readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');
  private people?: PeopleStore;
  private readonly destruccion = inject(DestroyRef);
  readonly obligacionVinculada = signal<string | undefined>(undefined);
  readonly deudaVinculada = computed(() => {
    const id = this.obligacionVinculada();
    return id ? (this.people?.deudas() ?? []).find((deuda) => deuda.id === id) : undefined;
  });
  readonly condicionesDeSoloLectura = computed(
    () => !!this.model['id'] && !!this.obligacionVinculada() && !this.capabilities.allows(P.movimientos.crear),
  );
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

  constructor() {
    const context = this.store.form()!;
    const m = context.movement;
    const kindInicial = tipoInicial(context.kind, !!m, this.compacto());
    this.model = {
      kind: isMovementKind(kindInicial) ? kindInicial : '',
      date: m?.date ?? this.store.hoy(),
      time: m?.hora ?? '',
      accountId: context.accountId ?? m?.accountId ?? this.cuentaPredeterminada(),
      targetId: context.targetId ?? '',
      description: m?.description ?? '',
      amount: Math.abs(m?.amount ?? 0),
      category: m?.category ?? '',
      person: m?.person ?? '',
      counterpartyId: '',
      borrowedCardName: '',
      id: m?.id,
      notificationId: context.notificationId,
      ownership: m?.ownership ?? 'own',
      recurring: String(m?.recurring ?? false),
      recurrence: m?.recurrence ?? 'monthly',
      installmentCurrent: m?.installmentCurrent ?? 1,
      installmentTotal: m?.installmentTotal ?? 1,
      cardBucket: m?.cardBucket,
      loanProduct: m?.loanProduct ?? 'personal',
      cardMode: 'purchase',
      operationType: m ? operacionDe(m) : operacionPedida(context.operationType, context.kind),
      originalCurrency: m?.originalCurrency ?? baseCurrency(),
      originalAmount: m?.originalAmount ?? 0,
      ...tasaGuardada(m),
    };
    this.masAbierto.set(masOpcionesAbiertas(this.model, {}));
    if (m?.obligationId) this.cargarCondiciones(m.obligationId);
    effect(() => {
      if (masOpcionesAbiertas({}, this.errores.porCampo())) this.masAbierto.set(true);
    });
  }

  private cargarCondiciones(obligacion: string): void {
    const people = this.injector.get(PeopleStore);
    this.people = people;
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

  private aplicarCondiciones(deuda: DeudaConPersona): void {
    const producto = PRODUCTOS_POR_CODIGO[deuda.producto ?? 0];
    if (producto) {
      this.model.loanProduct = producto;
      this.model.operationType = 'credit';
    }
    if (deuda.tasaMensual !== null) this.model.monthlyRate = deuda.tasaMensual;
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
    this.model.kind = value;
    const disponibles = value === 'income' ? OPERACIONES_DE_INGRESO : OPERACIONES_DE_GASTO;
    if (!disponibles.includes(this.model.operationType)) this.setOperationType('normal');
    this.store.form.update((v) => (v ? { ...v, kind: value } : v));
  }

  setOperationType(value: string) {
    if (!isMovementOperationType(value)) return;
    this.model.operationType = value;
    if (value !== 'transfer' && value !== 'advance') this.model.targetId = '';
    if (value !== 'normal') this.model.recurring = 'false';
    if (value !== 'normal' && value !== 'received') this.model.category = '';
    if (value !== 'normal') this.model.person = '';
    if (value === 'normal' || value === 'transfer' || value === 'advance') this.model.counterpartyId = '';
    if (!this.cuentaAdmitida(this.store.account(this.model.accountId)?.type)) this.model.accountId = '';
  }

  private cuentaPredeterminada(): string {
    return this.store.data().accounts.find((cuenta) => cuenta.isDefault)?.id ?? '';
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
      this.monedaDeCompra(),
    )
      .withAll()
      .build();
  }

  readonly monedasDeCompra = computed<readonly UiOption[]>(() => opcionesDeMoneda((clave) => this.i18n.t(clave)));

  monedaDeCompra(): string {
    const tarjeta = this.store.account(this.model.accountId);
    if (tarjeta?.type === 'credit' && !tarjeta.dualCurrency) return tarjeta.currency === 'USD' ? 'USD' : baseCurrency();
    return this.model.originalCurrency === 'USD' ? 'USD' : baseCurrency();
  }

  elegirMonedaDeCompra(moneda: string): void {
    this.model.originalCurrency = moneda;
  }

  private mostrarErrores(errores: Readonly<Record<string, string>>): void {
    this.errores.definir(errores);
    this.error.set(this.i18n.t('form.movement.error.reviewFields'));
    afterNextRender(() => this.anfitrion.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), {
      injector: this.injector,
    });
  }

  alEditar(evento: Event): void {
    const campo = evento.target instanceof HTMLElement ? evento.target.getAttribute('name') : null;
    if (campo) this.errores.limpiar(campo);
  }

  private condicionesNuevas(): CondicionesDeCredito | null {
    const deuda = this.deudaVinculada();
    if (!deuda || !this.model.id || this.condicionesDeSoloLectura()) return null;
    const tasa = this.model.monthlyRate;
    const plazo = Number(this.model.termMonths);
    const nuevas: CondicionesDeCredito = {
      producto: this.model.loanProduct,
      tasaMensual: tasa === undefined || tasa === null || !Number.isFinite(Number(tasa)) ? null : Number(tasa),
      plazoMeses: plazo > 0 ? Math.round(plazo) : null,
    };
    const iguales =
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
        this.store.form.set(null);
      },
      {
        loading: this.i18n.t('form.movement.toast.loading'),
        success: this.i18n.t('form.movement.toast.success'),
        error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
      },
    );
  }

  async submit() {
    try {
      this.error.set('');
      this.errores.definir({});
      const condiciones = this.condicionesNuevas();
      const original = this.model.id ? this.store.movimiento(this.model.id) : undefined;
      if (condiciones && original?.loanRole) return await this.guardarSoloCondiciones(condiciones);
      const intencion = intencionDelFormulario(this.model, {
        moneda: this.visibility().showCurrency ? 'USD' : this.monedaDeCompra(),
        personaPorNombre: (nombre) => this.store.data().people.find((persona) => persona.name === nombre),
        movimiento: (id) => this.store.movimiento(id),
      });
      const invalido = this.movementCommands.validar(intencion);
      if (invalido) {
        this.error.set(invalido);
        return;
      }
      const guardar = async () => {
        if (condiciones) await this.movementCommands.actualizarCondiciones(this.obligacionVinculada()!, condiciones);
        await this.movementCommands.asentar(intencion);
      };
      await this.actions.run(this.saveActionKey, guardar, {
        loading: this.i18n.t('form.movement.toast.loading'),
        success: this.i18n.t('form.movement.toast.success'),
        error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
      });
    } catch (e) {
      const deLaApi = erroresPorCampo(e, CAMPOS_DE_LA_API);
      if (Object.keys(deLaApi).length > 0) return this.mostrarErrores(deLaApi);
      this.error.set(e instanceof Error ? e.message : this.i18n.t('form.movement.error.saveFailed'));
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

function operacionDe(movimiento: Movement | undefined): MovementOperationType {
  if (movimiento?.movementSubtype === 'transfer') return 'transfer';
  if (movimiento?.movementSubtype === 'advance') return 'advance';
  if (movimiento?.loanProduct && movimiento.loanRole) return 'credit';
  if (movimiento?.loanRole) return 'loan';
  return 'normal';
}
