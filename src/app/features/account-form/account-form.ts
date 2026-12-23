import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmInput } from '@spartan-ng/helm/input';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormField, FormRoot, form, type FieldTree } from '@angular/forms/signals';
import {
  AccountViewType,
  type ApiExchangeRate,
  type CardBucket,
  FinanceApiClient,
  type ParDeTasa,
  PRIORIDAD_EN_DOLARES,
  PRIORIDAD_EN_PESOS,
  claveDeConcepto,
  completarPrioridad,
} from '@core/api';
import {
  Account,
  CAPABILITIES,
  AppStore,
  type Movement,
  CatalogCommands,
  TasaDeCambio,
  precargaDeTasa,
} from '@core/state';
import { EstadoDeTasaComponent } from '@shared/tasas';
import { COLORES_DE_CUENTA } from '@core/state/colores-de-cuenta';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas/carrusel-paginas';
import {
  aplicarAbono,
  comprasPendientes,
  ordenDeAbono,
  saldosPorConcepto,
  traerMovimientosDeTarjetas,
} from '@shared/tarjetas';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { FinAcciones, OverlayComponent } from '@ui/overlay';
import { UiOption, UiSelectComponent } from '@ui/select';
import { UiSelectOrCreateComponent } from '@ui/select-or-create';
import { textoParaCrear } from '@ui/select-or-create/select-or-create';
import { MontoInputDirective } from '@ui/monto-input';
import { NumericInputDirective } from '@ui/numeric-input';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { AsyncActionService } from '@core/utils';
import { baseCurrency, isForeignCurrency, opcionesDeMoneda, textoDeTasa } from '@core/utils/money';
import { mensualDesdeAnual } from '@core/utils/tasas';
import { type DatosDeCuenta, esquemaDeCuenta } from './account-form.schema';
import { permisoParaTipoDeCuenta } from '@shared/cuenta-al-vuelo/propuesta-de-cuenta';

export function permisoParaEditarCuenta(tipo: AccountViewType): string {
  return tipo === 'credit' ? P.cuentas.tarjetas.editar : P.cuentas.editar;
}

let siguienteAltaEmisor = 0;

function datosIniciales(cuenta: Account | null, tipoNuevo: AccountViewType): DatosDeCuenta {
  return {
    name: cuenta?.name ?? '',
    type: cuenta?.type ?? tipoNuevo,
    currency: cuenta?.currency ?? baseCurrency(),
    opening: 0,
    lastFour: cuenta?.lastFour ?? '',
    exchangeRate: null,
    exchangeRateExact: '',
    exchangeRatePrefilled: false,
    issuerId: cuenta?.issuerId ?? '',
    limit: cuenta?.limit ?? null,
    cutDay: cuenta?.cutDay ?? null,
    dueDay: cuenta?.dueDay ?? null,
    monthlyRate: cuenta?.annualRate !== undefined ? mensualDesdeAnual(cuenta.annualRate) : null,
    monthlyFee: cuenta?.monthlyFee ?? 0,
    monedaDePrioridad: 'pesos',
    abonoDePrueba: 300000,
  };
}

@Component({
  selector: 'fin-account-form',
  imports: [
    HlmTooltip,
    CarruselPaginasComponent,
    PaginaDirective,
    HlmButton,
    HlmPopoverImports,
    HlmCheckbox,
    HlmInput,
    FormField,
    FormRoot,
    NgTemplateOutlet,
    OverlayComponent,
    FinAcciones,
    UiSelectComponent,
    UiSelectOrCreateComponent,
    NumericInputDirective,
    MontoInputDirective,
    FieldComponent,
    IconComponent,
    EstadoDeTasaComponent,
  ],
  providers: [TasaDeCambio],
  templateUrl: './account-form.html',
})
export class AccountFormComponent implements OnInit {
  readonly modo = input<'normal' | 'al-vuelo'>('normal');
  readonly incrustada = input(false);
  readonly tipoSugerido = input<AccountViewType | null>(null);
  readonly monedaSugerida = input<'COP' | 'USD' | null>(null);
  readonly tiposAdmitidos = input<readonly AccountViewType[] | null>(null);
  readonly creada = output<Account>();
  readonly cancelada = output<void>();

  private readonly capabilities = inject(CAPABILITIES);
  private readonly store = inject(AppStore);
  private readonly catalogCommands = inject(CatalogCommands);
  readonly i18n = inject(I18nService);
  readonly error = signal('');
  readonly editing = this.store.form()?.account ?? null;
  readonly colores = COLORES_DE_CUENTA;
  readonly color = signal<string | null>(this.editing?.color ?? null);
  readonly coloresPorVista = signal(3);
  private readonly paletaDeCuenta = viewChild<ElementRef<HTMLElement>>('paletaDeCuenta');
  readonly paginaDeLaPaleta = computed(() => {
    const elegido = this.colores.findIndex((opcion) => opcion.valor === this.color());
    return Math.max(0, Math.min(elegido, this.colores.length - this.coloresPorVista()));
  });
  private readonly medirPaletaDeCuenta = afterRenderEffect((limpiar) => {
    const elemento = this.paletaDeCuenta()?.nativeElement;
    if (!elemento || typeof ResizeObserver === 'undefined') return;
    const medir = () => this.coloresPorVista.set(elemento.clientWidth >= 280 ? 4 : 3);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    limpiar(() => observador.disconnect());
  });
  readonly modelo = signal(datosIniciales(this.editing, this.store.form()?.accountType ?? 'savings'));
  readonly formulario = form(
    this.modelo,
    esquemaDeCuenta((clave) => this.i18n.t(clave)),
    { name: 'cuenta', submission: { action: async () => this.save() } },
  );

  ngOnInit(): void {
    if (this.modo() !== 'al-vuelo') return;
    this.modelo.update((datos) => ({
      ...datos,
      type: this.tipoSugerido() ?? this.tiposAdmitidos()?.[0] ?? datos.type,
      currency: this.monedaSugerida() ?? datos.currency,
    }));
  }

  private readonly tasaDeCambio = inject(TasaDeCambio);
  private readonly parDeTasa = computed<ParDeTasa | null>(() => {
    const { currency, type } = this.modelo();
    const base = this.store.baseCurrency();
    if (currency !== 'USD' || type === 'credit' || base === currency) return null;
    return { from: currency, to: base, date: this.store.hoy() };
  });
  private readonly consultarTasa = effect(() => {
    const par = this.parDeTasa();
    untracked(() => this.tasaDeCambio.consultar(par));
  });
  private readonly precargarTasa = effect(() => {
    const consulta = this.tasaDeCambio.consulta();
    untracked(() => {
      const precarga = precargaDeTasa(this.modelo(), consulta);
      if (!precarga) return;
      this.modelo.update((datos) => ({
        ...datos,
        exchangeRate: precarga.exchangeRate,
        exchangeRateExact: precarga.exchangeRateExact ?? '',
        exchangeRatePrefilled: precarga.exchangeRatePrefilled ?? false,
      }));
    });
  });

  usarCorreccion(corregida: ApiExchangeRate): void {
    this.modelo.update((datos) => ({ ...datos, exchangeRateExact: corregida.rate, exchangeRatePrefilled: false }));
  }

  readonly accountTypes = computed(() =>
    (['savings', 'checking', 'cash', 'wallet', 'other', 'credit'] as const)
      .map((value) => ({
        value,
        label: this.i18n.t(`form.account.type.${value}`),
        permiso: permisoParaTipoDeCuenta(value),
      }))
      .filter((option) => this.capabilities.allows(option.permiso))
      .filter((option) => this.tiposAdmitidos()?.includes(option.value) ?? true),
  );
  readonly currencyOptions = computed<readonly UiOption[]>(() => opcionesDeMoneda((clave) => this.i18n.t(clave)));
  readonly bimoneda = signal(this.editing?.dualCurrency === true);
  readonly aplicarPrioridad = signal(this.editing?.applyPaymentPriority !== false);
  readonly cobrarInteresAUnaCuota = signal(this.editing?.chargesInterestOnSingleInstallment === true);
  readonly monedasDePrioridad = computed<readonly UiOption[]>(() => [
    { value: 'pesos', label: this.i18n.t('form.account.priority.local') },
    { value: 'dolares', label: this.i18n.t('form.account.priority.foreign') },
  ]);
  readonly prioridadEnPesos = signal<CardBucket[]>(
    completarPrioridad(this.editing?.paymentPriority, PRIORIDAD_EN_PESOS),
  );
  readonly prioridadEnDolares = signal<CardBucket[]>(
    completarPrioridad(this.editing?.foreignPaymentPriority, PRIORIDAD_EN_DOLARES),
  );
  private prioridadActiva() {
    const { currency, monedaDePrioridad } = this.modelo();
    const moneda = this.bimoneda() ? monedaDePrioridad : currency === 'USD' ? 'dolares' : 'pesos';
    return moneda === 'pesos' ? this.prioridadEnPesos : this.prioridadEnDolares;
  }

  alternarBimoneda(valor: boolean): void {
    this.bimoneda.set(valor);
    if (!valor)
      this.modelo.update((datos) => ({ ...datos, monedaDePrioridad: datos.currency === 'USD' ? 'dolares' : 'pesos' }));
  }
  readonly paymentPriorityOrder = computed(() => this.prioridadActiva()());
  etiquetaDeConcepto(concepto: number): string {
    return this.i18n.t(`card.bucket.${claveDeConcepto(concepto) ?? 'fees'}`);
  }
  private readonly draggedPriorityIndex = signal<number | null>(null);
  movePriority(index: number, delta: -1 | 1): void {
    const target = index + delta;
    this.prioridadActiva().update((order) => {
      if (target < 0 || target >= order.length) return order;
      const next = [...order];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
  startDragPriority(index: number): void {
    this.draggedPriorityIndex.set(index);
  }
  dropPriority(index: number): void {
    const from = this.draggedPriorityIndex();
    this.draggedPriorityIndex.set(null);
    if (from === null || from === index) return;
    this.prioridadActiva().update((order) => {
      const next = [...order];
      const [moved] = next.splice(from, 1);
      next.splice(index, 0, moved);
      return next;
    });
  }
  esTarjeta(): boolean {
    return this.modelo().type === 'credit';
  }
  private readonly injector = inject(Injector);
  readonly abonoDePrueba = computed(() => this.modelo().abonoDePrueba ?? 0);
  private readonly comprasDeLaTarjeta = signal<readonly Movement[]>([]);
  private readonly traerCompras = effect(() => {
    const tarjeta = this.editing;
    if (!tarjeta || tarjeta.type !== 'credit' || this.store.remoteState() !== 'ready') return;
    untracked(() => {
      void traerMovimientosDeTarjetas(this.injector.get(FinanceApiClient), this.i18n, this.store.kindCatalog(), [
        tarjeta.id,
      ])
        .then((lista) => this.comprasDeLaTarjeta.set(lista))
        .catch(() => this.comprasDeLaTarjeta.set([]));
    });
  });
  readonly vistaPrevia = computed(() => {
    const configurada = isForeignCurrency(this.editing?.currency) ? this.prioridadEnDolares() : this.prioridadEnPesos();
    const prioridad = ordenDeAbono(configurada, this.aplicarPrioridad());
    const saldos = saldosPorConcepto(comprasPendientes(this.comprasDeLaTarjeta(), prioridad), prioridad);
    return aplicarAbono(saldos, this.abonoDePrueba(), !this.aplicarPrioridad());
  });
  dinero(valor: number): string {
    return this.store.money(valor);
  }
  primerosConceptos(): string {
    return this.paymentPriorityOrder()
      .slice(0, 6)
      .map((concepto, i) => `${i + 1}. ${this.etiquetaDeConcepto(concepto)}`)
      .join(' · ');
  }
  restablecerPrioridad(): void {
    const activa = this.prioridadActiva();
    activa.set(activa === this.prioridadEnPesos ? [...PRIORIDAD_EN_PESOS] : [...PRIORIDAD_EN_DOLARES]);
  }
  readonly issuerOptions = computed<readonly UiOption[]>(() =>
    this.store
      .data()
      .people.filter((persona) => persona.kind === 'institution')
      .map((persona) => ({ value: persona.id, label: persona.name })),
  );
  readonly puedeCrearEmisor = computed(() => this.capabilities.allows(P.personas.crear));

  readonly tituloAltaEmisorId = `alta-emisor-cuenta-${siguienteAltaEmisor++}`;
  readonly altaEmisorAbierta = signal(false);
  readonly nombreDelEmisor = signal('');
  readonly guardandoEmisor = signal(false);
  readonly nombreDeAltaValido = computed(() =>
    textoParaCrear(this.issuerOptions(), this.nombreDelEmisor(), this.puedeCrearEmisor()),
  );

  cerrarAltaEmisor(disparador: HTMLButtonElement, evento?: Event): void {
    evento?.preventDefault();
    evento?.stopPropagation();
    this.altaEmisorAbierta.set(false);
    setTimeout(() => disparador.focus({ preventScroll: true }));
  }

  async guardarAltaEmisor(evento: Event, disparador: HTMLButtonElement): Promise<void> {
    evento.preventDefault();
    evento.stopPropagation();
    const nombre = this.nombreDeAltaValido();
    if (!nombre || this.guardandoEmisor()) return;
    this.guardandoEmisor.set(true);
    try {
      if (await this.crearEmisor(nombre)) {
        this.nombreDelEmisor.set('');
        if (this.altaEmisorAbierta()) this.cerrarAltaEmisor(disparador);
      }
    } finally {
      this.guardandoEmisor.set(false);
    }
  }

  elegirEmisor(issuerId: string): void {
    this.modelo.update((datos) => ({ ...datos, issuerId }));
  }

  async crearEmisor(nombre: string): Promise<boolean> {
    if (!this.puedeCrearEmisor()) return false;
    const creado = await this.actions
      .run(`account:issuer:${nombre}`, () => this.catalogCommands.createCounterparty(nombre, 'institution'), {
        loading: this.i18n.t('form.account.issuer.creating'),
        success: this.i18n.t('form.account.issuer.created', { name: nombre }),
        error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
      })
      .catch(() => null);
    if (creado) this.elegirEmisor(creado.id);
    return !!creado;
  }
  readonly actions = inject(AsyncActionService);
  readonly saveActionKey = this.editing ? `account:update:${this.editing.id}` : 'account:create';
  readonly title = computed(() =>
    this.i18n.t(
      this.editing
        ? this.editing.type === 'credit'
          ? 'form.account.title.editCard'
          : 'form.account.title.edit'
        : 'form.account.title.create',
    ),
  );
  readonly typeLabel = computed(() => (this.editing ? this.i18n.t(`form.account.type.${this.editing.type}`) : ''));

  mensaje(campo: FieldTree<unknown>): string {
    const estado = campo();
    return estado.touched() ? (estado.errors()[0]?.message ?? '') : '';
  }

  closed = () => {
    if (this.modo() === 'al-vuelo') this.cancelada.emit();
    else this.store.form.set(null);
  };
  private datosDeCredito(datos: DatosDeCuenta) {
    return {
      limit: Number(datos.limit),
      cutDay: Number(datos.cutDay),
      dueDay: Number(datos.dueDay),
      monthlyRate: Number(datos.monthlyRate),
      issuerId: datos.issuerId,
      paymentPriority: this.prioridadEnPesos(),
      foreignPaymentPriority: this.prioridadEnDolares(),
      monthlyFee: Number(datos.monthlyFee) || 0,
      dualCurrency: this.bimoneda(),
      applyPaymentPriority: this.aplicarPrioridad(),
      chargesInterestOnSingleInstallment: this.cobrarInteresAUnaCuota(),
    };
  }

  async save() {
    if (this.editing) return this.saveChanges(this.editing);
    const datos = this.modelo();
    try {
      this.error.set('');
      const permiso = permisoParaTipoDeCuenta(datos.type);
      if (!this.capabilities.allows(permiso)) throw new Error(this.i18n.t('form.account.error.forbidden'));
      const creada = await this.actions.run(
        this.saveActionKey,
        () =>
          this.catalogCommands.createAccount(
            datos.name,
            datos.type,
            datos.type === 'credit' ? 0 : Number(datos.opening),
            datos.currency,
            textoDeTasa(Number(datos.exchangeRate), datos.exchangeRateExact),
            this.datosDeCredito(datos),
            datos.lastFour,
            datos.type === 'credit' ? undefined : datos.issuerId,
            this.color(),
          ),
        {
          loading: this.i18n.t('form.account.toast.loading'),
          success: this.i18n.t('form.account.toast.success'),
          error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.account.error.saveFailed')),
        },
      );
      if (this.modo() === 'al-vuelo') this.creada.emit(creada);
      else this.store.form.set(null);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : this.i18n.t('form.account.error.saveFailed'));
    }
  }

  private async saveChanges(account: Account) {
    const datos = this.modelo();
    try {
      this.error.set('');
      if (!this.capabilities.allows(permisoParaEditarCuenta(account.type)))
        throw new Error(this.i18n.t('form.account.error.forbidden'));
      await this.actions.run(
        this.saveActionKey,
        () =>
          this.catalogCommands.updateAccount(account, {
            name: datos.name,
            lastFour: datos.lastFour,
            issuerId: datos.issuerId,
            credit: this.datosDeCredito(datos),
            color: this.color(),
          }),
        {
          loading: this.i18n.t('form.account.toast.updating'),
          success: this.i18n.t('form.account.toast.updated'),
          error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.account.error.saveFailed')),
        },
      );
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : this.i18n.t('form.account.error.saveFailed'));
    }
  }
}
