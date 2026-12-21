import { mensualDesdeAnual } from '@core/utils/tasas';
import { usoDeCredito } from '../../../features/accounts/dominio/uso-de-credito';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient, claveDeConcepto } from '@core/api';
import { CARD_BUCKET } from '@core/api/card-buckets';
import type { ApiInvestmentOperation, ApiSharedPurchase, ApiSettlement, ApiValuation } from '@core/api';
import { parseMoney } from '@core/utils';
import { fechaDeReverso } from '@core/utils/dates';
import { I18nService } from '@core/i18n';
import { CompromisosService, type Compromiso } from '@core/compromisos';
import { P } from '@core/modelo';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { permisoParaEditarCuenta } from '@features/account-form';
import { PeopleStore } from '@features/people';
import { claseDeFlujo } from '@core/state';
import type { Account, Movement } from '@core/state';
import {
  CAPABILITIES,
  AccountsCommands,
  AppStore,
  CatalogCommands,
  FEATURES,
  MovementCommands,
  PeopleCommands,
} from '@core/state';
import { puedeReversar } from '@core/state/operacion/reverso';
import {
  CANTIDAD_DE_RECIENTES,
  RecientesDeCuenta,
  MovementsBookService,
  claseDeMovimiento,
  colorDeImporte,
  tipoDeMovimiento,
} from '@shared/movements';
import { PresentadorDeCompromisos } from '@shared/compromisos';
import { SIN_DATO, variacionDeInversion } from '@shared/utils';

import { Pantalla } from '@ui/pantalla';
import { InspectorCard } from './inspector-card';
import { datosDeFichaMovil } from './historial-de-inversion';
import { InspectorInversion } from './inspector-inversion';
import { OrigenDelMovimiento } from './origen-del-movimiento';
import { type ContextoDePresentacion, type EntidadResuelta, presentarEntidad } from './presentacion-de-entidad';

const TIPOS_DE_OPERACION: Readonly<Record<number, string>> = {
  1: 'contribution',
  2: 'withdrawal',
  3: 'buy',
  4: 'sell',
  5: 'dividend',
  6: 'fee',
};
const FUENTES_DE_VALORIZACION: Readonly<Record<number, string>> = { 1: 'marketPrice', 2: 'statement', 3: 'manual' };

@Injectable()
export class InspectorFachada {
  readonly claseDeFlujo = claseDeFlujo;
  readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  readonly P = P;
  readonly parseMoney = parseMoney;
  private readonly capabilities = inject(CAPABILITIES);
  private readonly features = inject(FEATURES);
  private readonly api = inject(FinanceApiClient);
  private readonly movementsBook = inject(MovementsBookService);
  private readonly router = inject(Router);
  private readonly movementCommands = inject(MovementCommands);
  private readonly accountsCommands = inject(AccountsCommands);
  private readonly peopleCommands = inject(PeopleCommands);
  private readonly catalogCommands = inject(CatalogCommands);

  readonly inspector = this.store.inspector;
  readonly prestamoEnInspector = signal<{ persona: string; deuda: string; nombre: string; movimiento?: string } | null>(
    null,
  );
  readonly volverAPrestamoDisponible = computed(() => {
    const estado = this.prestamoEnInspector();
    const actual = this.inspector();
    return estado && actual?.type === 'movement' && estado.movimiento === actual.id ? estado : null;
  });
  private readonly limpiarPrestamoFueraDeContexto = effect(() => {
    const actual = this.inspector();
    const origen = this.prestamoEnInspector();
    if (!origen) return;
    if (
      (actual?.type === 'person' && actual.id === origen.persona) ||
      (actual?.type === 'movement' && actual.id === origen.movimiento)
    )
      return;
    this.prestamoEnInspector.set(null);
  });
  volverAPrestamo(): void {
    const estado = this.volverAPrestamoDisponible();
    if (!estado) return;
    this.prestamoEnInspector.set({ ...estado, movimiento: undefined });
    this.store.inspect('person', estado.persona);
  }
  readonly cardPaymentMode = this.store.cardPaymentMode;
  readonly calendarReturnDate = this.store.calendarReturnDate;
  readonly tipo = computed(() => this.store.inspector()?.type);
  readonly diaInspeccionado = computed(() => this.store.inspector()?.id ?? this.store.selectedCalendarDate());
  readonly movimientosDelDia = computed(() => this.store.dayMoves(this.diaInspeccionado()));
  private readonly compromisos = inject(CompromisosService);
  private readonly solicitudDeCompromisos = this.compromisos.solicitar();
  private readonly presentadorDeCompromisos = inject(PresentadorDeCompromisos);
  readonly compromisosDelDia = computed(() =>
    this.presentadorDeCompromisos.presentarTodos(this.compromisos.delDia(this.diaInspeccionado())),
  );
  abrirCompromiso(compromiso: Compromiso): void {
    if (compromiso.tipo === 'recurrente') this.presentadorDeCompromisos.abrir(compromiso);
    else this.presentadorDeCompromisos.inspeccionar(compromiso);
  }

  money(valor: number, moneda?: string): string {
    return this.store.money(valor, moneda);
  }

  nombreDeCuenta(id: string): string | undefined {
    return this.store.account(id)?.name;
  }

  cerrar(): void {
    this.store.inspector.set(null);
    this.store.cardPaymentMode.set(false);
  }

  readonly canReverseSelected = computed(() => {
    const movimiento = this.selectedMovement();
    if (!movimiento) return false;
    return puedeReversar(movimiento, this.store.account(movimiento.accountId)?.type, (permiso) => this.can(permiso));
  });
  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }

  private readonly pantalla = inject(Pantalla);
  readonly esMovil = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly cantidadDeRecientes = CANTIDAD_DE_RECIENTES;
  readonly tarjeta = new InspectorCard(() => this.selectedAccount());
  readonly origenDelMovimiento = new OrigenDelMovimiento();
  readonly recientes = new RecientesDeCuenta(() => (this.isAccountInspector() ? this.selectedAccount() : undefined));
  fechaCorta(iso: string): string {
    const fecha = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(fecha.getTime())) return iso;
    return new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(fecha);
  }
  verTodosLosMovimientos(id: string) {
    this.store.inspector.set(null);
    void this.router.navigate(['/movements'], { queryParams: { cuenta: id } });
  }

  openDayMovement(id: string) {
    this.store.calendarReturnDate.set(this.store.inspector()?.id ?? this.store.selectedCalendarDate());
    this.store.inspect('movement', id);
  }
  returnToCalendarDay() {
    const date = this.store.calendarReturnDate();
    if (!date) return;
    if (this.router.url.split('?')[0] === '/calendar') {
      this.store.selectedCalendarDate.set(date);
      this.store.calendarReturnDate.set(null);
      this.store.inspector.set(null);
      return;
    }
    this.store.inspect('day', date);
  }
  readonly selectedMovement = computed(() => this.store.movimiento(this.store.inspector()?.id));
  readonly claseDelMovimiento = computed(() => {
    const movimiento = this.selectedMovement();
    return movimiento ? claseDeMovimiento(movimiento) : 'transferencia';
  });
  readonly colorDelMonto = computed(() => {
    const movimiento = this.selectedMovement();
    return movimiento ? colorDeImporte(tipoDeMovimiento(movimiento)) : 'text-foreground';
  });
  private readonly categoriaDelMovimiento = computed(() => {
    const nombre = this.selectedMovement()?.category;
    return nombre ? this.store.categories().find((categoria) => categoria.name === nombre) : undefined;
  });
  readonly iconoDeCategoria = computed(() => this.categoriaDelMovimiento()?.icon ?? null);
  readonly colorDeCategoria = computed(() => this.categoriaDelMovimiento()?.color ?? null);
  readonly selectedAccount = computed(() => this.store.account(this.store.inspector()?.id ?? ''));
  readonly isAccountInspector = computed(() => {
    const type = this.store.inspector()?.type;
    return type === 'card' || type === 'account';
  });
  entidadEmisoraDeCuenta(cuenta: Account): string {
    const vinculada = this.store.data().people.find((persona) => persona.id === cuenta.issuerId);
    const tarjeta = this.store.tarjetasCrudas().find((item) => item.id === cuenta.id);
    return (
      vinculada?.name?.trim() ||
      tarjeta?.issuerEntity?.name?.trim() ||
      tarjeta?.issuer?.trim() ||
      cuenta.institution?.trim() ||
      SIN_DATO
    );
  }

  tasaMensualDeCuenta(cuenta: Account): string {
    return cuenta.annualRate !== undefined && Number.isFinite(cuenta.annualRate)
      ? new Intl.NumberFormat(this.store.preferences().locale, { style: 'percent', maximumFractionDigits: 4 }).format(
          mensualDesdeAnual(cuenta.annualRate) / 100,
        )
      : SIN_DATO;
  }

  usoDeCuenta(account: Account): number {
    return usoDeCredito(this.store.deudaDe(account), account.limit).porcentaje;
  }
  displayBalance(account: Account): number {
    const value = this.store.balance(account);
    return account.type === 'credit' ? (value < 0 ? -value : 0) : value;
  }
  typeCardLabel(type: Account['type']): string {
    return this.i18n.t(`accounts.cards.type.${type}`);
  }
  private readonly people = inject(PeopleStore);
  private readonly destruccion = inject(DestroyRef);
  private readonly deudasDePersona = effect(() => {
    const inspector = this.store.inspector();
    const necesitaDeudas =
      inspector?.type === 'person' || (inspector?.type === 'movement' && !!this.selectedMovement()?.obligationId);
    untracked(() => (necesitaDeudas ? this.people.solicitar(this.destruccion) : this.people.soltar(this.destruccion)));
  });
  readonly deudaDelMovimiento = computed(() => {
    const obligacion = this.selectedMovement()?.obligationId;
    return obligacion ? this.people.deudas().find((d) => d.id === obligacion) : undefined;
  });
  readonly selectedPerson = computed(() => this.people.personas().find((p) => p.id === this.store.inspector()?.id));
  readonly selectedInvestment = computed(() =>
    this.store.data().investments.find((i) => i.id === this.store.inspector()?.id),
  );
  readonly historialDeInversion = new InspectorInversion(() =>
    this.store.inspector()?.type === 'investment' ? this.store.inspector()?.id : undefined,
  );
  readonly inversionEnMovil = computed(() => this.esMovil() && this.store.inspector()?.type === 'investment');
  private readonly inversionEnVistaAmplia = computed(() =>
    ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()),
  );
  readonly inversionEnUltra = computed(() => this.inversionEnVistaAmplia() && this.inspector()?.type === 'investment');
  readonly abrirMovimientoDeInversionDisponible = computed(
    () => this.inversionEnVistaAmplia() && this.can(P.movimientos.ver),
  );
  readonly cargandoMovimientoDeInversion = signal<string | null>(null);
  readonly inversionDeOrigen = computed(() => {
    const actual = this.inspector();
    if (
      !this.abrirMovimientoDeInversionDisponible() ||
      actual?.type !== 'movement' ||
      actual.previous?.type !== 'investment'
    )
      return null;
    return this.store.data().investments.find((inversion) => inversion.id === actual.previous?.id) ?? null;
  });

  async abrirMovimientoDeInversion(id: string): Promise<void> {
    const origen = this.inspector();
    const org = this.store.organization()?.id;
    if (
      !this.abrirMovimientoDeInversionDisponible() ||
      origen?.type !== 'investment' ||
      !this.historialDeInversion.operaciones()?.some((operacion) => operacion.movement === id) ||
      this.cargandoMovimientoDeInversion()
    )
      return;
    const vigente = () =>
      this.inspector() === origen &&
      this.store.organization()?.id === org &&
      this.abrirMovimientoDeInversionDisponible();
    this.cargandoMovimientoDeInversion.set(id);
    try {
      if (!this.store.movimiento(id)) {
        const movimiento = await firstValueFrom(this.api.movement(id));
        if (!vigente()) return;
        if (movimiento.id !== id) throw new Error();
        this.store.recordarMovimientos([toMovement(this.i18n, this.store.kindCatalog(), movimiento)]);
      }
      if (vigente()) this.store.inspect('movement', id);
    } catch {
      if (vigente()) this.store.toast.set(this.i18n.t('table.error.title'));
    } finally {
      this.cargandoMovimientoDeInversion.set(null);
    }
  }

  volverAInversion(): void {
    const inversion = this.inversionDeOrigen();
    if (inversion) this.store.inspect('investment', inversion.id);
  }
  readonly datosDeInversionMovil = computed(() => {
    const inversion = this.selectedInvestment();
    if (!inversion) return [];
    const etiqueta = (clave: string) => this.i18n.t(`workspace.inspector.facts.${clave}`);
    return datosDeFichaMovil(
      this.inspectorFacts(),
      { excluir: [etiqueta('instrument'), etiqueta('value')], conTono: [etiqueta('gain'), etiqueta('variation')] },
      variacionDeInversion(inversion.value, inversion.cost, inversion.sinValoracion).clase,
    );
  });
  puedeReversarInversion(): boolean {
    return this.can(P.patrimonio.inversiones.editar);
  }
  fechaDeOperacion(iso: string): string {
    return iso.slice(0, 10);
  }
  etiquetaDeConcepto(concepto: number): string {
    return this.i18n.t(`card.bucket.${claveDeConcepto(concepto) ?? 'fees'}`);
  }
  claveDeOperacion(tipo: number): string {
    return `form.investment.operation.type.${TIPOS_DE_OPERACION[tipo] ?? 'contribution'}`;
  }
  claveDeFuente(fuente: number): string {
    return `form.investment.valuation.source.${FUENTES_DE_VALORIZACION[fuente] ?? 'manual'}`;
  }
  private readonly entidad = computed<EntidadResuelta>(() => {
    const seleccionada = this.store.inspector();
    switch (seleccionada?.type) {
      case 'movement':
        return { tipo: 'movimiento', movimiento: this.selectedMovement(), deuda: this.deudaDelMovimiento() };
      case 'account':
        return { tipo: 'cuenta', cuenta: this.selectedAccount() };
      case 'card':
        return { tipo: 'tarjeta', cuenta: this.selectedAccount() };
      case 'person':
        return { tipo: 'persona', persona: this.selectedPerson() };
      case 'investment':
        return { tipo: 'inversion', inversion: this.selectedInvestment() };
      default: {
        const fecha = seleccionada?.id ?? this.store.selectedCalendarDate();
        return { tipo: 'dia', fecha, operaciones: this.store.dayMoves(fecha).length };
      }
    }
  });
  private readonly contextoDePresentacion = computed<ContextoDePresentacion>(() => ({
    t: (clave, parametros) => this.i18n.t(clave, parametros),
    money: (valor, moneda) => this.store.money(valor, moneda),
    number: (valor, decimales) => this.store.number(valor, decimales),
    accountName: (id) => this.store.account(id)?.name,
    nombreDeInversion: (id: string) => this.store.data().investments.find((i) => i.id === id)?.name,
    entidadDeInversion: (id: string) => {
      if (!this.can(P.patrimonio.ver)) return undefined;
      const inversion = this.store.data().investments.find((i) => i.id === id);
      return inversion?.institutionId ? inversion.institution : undefined;
    },
    accountType: (id) => this.store.account(id)?.type,
    fechaLarga: (iso) =>
      new Intl.DateTimeFormat(this.store.preferences().locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
        new Date(`${iso}T00:00:00Z`),
      ),
    montoDe: (cuenta) => (cuenta.type === 'credit' ? this.store.deudaDe(cuenta) : this.store.balance(cuenta)),
  }));
  private readonly presentacion = computed(() => presentarEntidad(this.entidad(), this.contextoDePresentacion()));
  readonly inspectorTitle = computed(() =>
    this.inversionEnMovil() ? this.i18n.t('workspace.inspector.title.investment') : this.presentacion().titulo,
  );
  readonly inspectorAmount = computed(() => this.presentacion().monto);
  readonly inspectorSubtitle = computed(() => this.presentacion().subtitulo);
  readonly inspectorFacts = computed(() => this.presentacion().hechos);
  readonly datosDeCuenta = computed(() => {
    const ocultas = [this.i18n.t('workspace.inspector.facts.lastFour')];
    if (this.esMovil()) ocultas.push(this.i18n.t('workspace.inspector.facts.currency'));
    return this.inspectorFacts().filter(([etiqueta, valor]) => valor !== SIN_DATO && !ocultas.includes(etiqueta));
  });
  editSelected() {
    const m = this.selectedMovement();
    if (m) this.store.open(m.kind, m.accountId, m);
  }
  askReverse(): void {
    const movement = this.selectedMovement();
    if (!movement) return;
    this.confirmKind.set('reverse');
    this.pendingConfirm.set({ kind: 'reverse', movement, restore: this.store.inspector() });
    this.store.inspector.set(null);
  }
  askDeactivateAccount(): void {
    const account = this.selectedAccount();
    if (!account) return;
    const kind = account.type === 'credit' ? ('deactivateCard' as const) : ('deactivateAccount' as const);
    this.confirmKind.set(kind);
    this.pendingConfirm.set({ kind, account, restore: this.store.inspector() });
    this.store.inspector.set(null);
  }
  askReverseInvestmentOperation(operacion: ApiInvestmentOperation): void {
    if (!operacion.movement || operacion.reversedBy) return;
    this.confirmKind.set('reverseInvestmentOperation');
    this.pendingConfirm.set({ kind: 'reverseInvestmentOperation', operacion, restore: this.store.inspector() });
    this.store.inspector.set(null);
  }
  askVoidInvestmentValuation(valorizacion: ApiValuation): void {
    if (valorizacion.voided) return;
    this.confirmKind.set('voidInvestmentValuation');
    this.pendingConfirm.set({ kind: 'voidInvestmentValuation', valorizacion, restore: this.store.inspector() });
    this.store.inspector.set(null);
  }
  confirmPending(): void {
    const pending = this.pendingConfirm();
    this.pendingConfirm.set(null);
    if (pending?.kind === 'reverse') void this.reverseMovement(pending.movement);
    else if (pending?.kind === 'deactivateAccount' || pending?.kind === 'deactivateCard')
      void this.deactivateAccount(pending.account);
    else if (pending?.kind === 'reverseInvestmentOperation') {
      this.store.inspector.set(pending.restore);
      void this.reverseInvestmentOperation(pending.operacion);
    } else if (pending?.kind === 'voidInvestmentValuation') {
      this.store.inspector.set(pending.restore);
      void this.voidInvestmentValuation(pending.valorizacion);
    }
  }
  async reverseInvestmentOperation(operacion: ApiInvestmentOperation): Promise<void> {
    const inversion = this.selectedInvestment();
    if (!inversion || !operacion.movement) return;
    try {
      await this.catalogCommands.reverseInvestmentOperation(
        inversion.id,
        operacion.movement,
        fechaDeReverso(operacion.date, this.store.hoy()),
      );
    } catch (error) {
      this.store.toast.set(
        error instanceof Error ? error.message : this.i18n.t('workspace.messages.investmentReverseFailed'),
      );
    }
  }
  async voidInvestmentValuation(valorizacion: ApiValuation): Promise<void> {
    const inversion = this.selectedInvestment();
    if (!inversion) return;
    try {
      await this.catalogCommands.voidInvestmentValuation(inversion.id, valorizacion.id);
    } catch (error) {
      this.store.toast.set(
        error instanceof Error ? error.message : this.i18n.t('workspace.messages.investmentVoidFailed'),
      );
    }
  }
  dismissPending(): void {
    const pending = this.pendingConfirm();
    if (!pending) return;
    this.pendingConfirm.set(null);
    this.store.inspector.set(pending.restore);
  }
  readonly pendingConfirm = signal<
    | { kind: 'reverse'; movement: Movement; restore: ReturnType<AppStore['inspector']> }
    | {
        kind: 'reverseInvestmentOperation';
        operacion: ApiInvestmentOperation;
        restore: ReturnType<AppStore['inspector']>;
      }
    | { kind: 'voidInvestmentValuation'; valorizacion: ApiValuation; restore: ReturnType<AppStore['inspector']> }
    | { kind: 'deactivateAccount' | 'deactivateCard'; account: Account; restore: ReturnType<AppStore['inspector']> }
    | null
  >(null);
  private readonly confirmKind = signal<
    'reverse' | 'deactivateAccount' | 'deactivateCard' | 'reverseInvestmentOperation' | 'voidInvestmentValuation'
  >('reverse');
  readonly confirmPrefix = computed(() => `workspace.confirm.${this.confirmKind()}`);
  async reverseMovement(movement: Movement) {
    try {
      const pagina = this.store.remoteMovementPage();
      await this.movementCommands.reversar(movement);
      this.store.inspector.set(null);
      this.store.toast.set(this.i18n.t('workspace.messages.movementReversed'));
      await this.movementsBook.loadMovementPage(pagina);
    } catch (error) {
      this.store.toast.set(
        error instanceof Error ? error.message : this.i18n.t('workspace.messages.movementReverseFailed'),
      );
    }
  }
  async shareSelected() {
    const movement = this.selectedMovement();
    if (!movement) return;
    try {
      await this.movementCommands.compartir(movement);
      this.store.toast.set(this.i18n.t('workspace.messages.sharedPurchase'));
    } catch (error) {
      this.store.toast.set(
        error instanceof Error ? error.message : this.i18n.t('workspace.messages.sharedPurchaseFailed'),
      );
    }
  }
  async issueSelectedSettlement() {
    const person = this.selectedPerson();
    if (!person) return;
    try {
      const emitida = await this.peopleCommands.liquidar(person.id, this.store.hoy());
      this.store.toast.set(this.i18n.t('workspace.messages.settlementIssued', { name: person.name }));
      this.personSettlements.update((liquidaciones) => (liquidaciones ? [emitida, ...liquidaciones] : liquidaciones));
    } catch (error) {
      this.store.toast.set(error instanceof Error ? error.message : this.i18n.t('workspace.messages.settlementFailed'));
    }
  }
  readonly personPurchases = signal<
    readonly { id: string; date: string; description: string; share: number; total: number }[] | null
  >(null);
  readonly personSettlements = signal<readonly ApiSettlement[] | null>(null);
  private readonly idDePersonaInspeccionada = computed(() =>
    this.store.inspector()?.type === 'person' ? this.selectedPerson()?.id : undefined,
  );
  private readonly cargaDePersona = effect(() => {
    const id = this.idDePersonaInspeccionada();
    untracked(() => void this.cargarHistorialDePersona(id ?? null));
  });

  private async cargarHistorialDePersona(personId: string | null): Promise<void> {
    this.personPurchases.set(null);
    this.personSettlements.set(null);
    if (!personId || !this.features.enabled('people.history')) return;
    const [compras, liquidaciones] = await Promise.allSettled([
      this.can(P.personas.compras.listar) ? firstValueFrom(this.api.sharedPurchases()) : Promise.resolve(null),
      this.can(P.personas.liquidaciones.listar) ? firstValueFrom(this.api.settlements()) : Promise.resolve(null),
    ]);
    if (this.selectedPerson()?.id !== personId) return;
    if (compras.status === 'fulfilled' && compras.value)
      this.personPurchases.set(this.comprasDe(personId, compras.value));
    if (liquidaciones.status === 'fulfilled' && liquidaciones.value)
      this.personSettlements.set(
        liquidaciones.value
          .filter((settlement) => settlement.counterparty.id === personId)
          .slice()
          .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
      );
  }

  private comprasDe(personId: string, compras: readonly ApiSharedPurchase[]) {
    return compras
      .flatMap((compra) => {
        const parte = compra.allocation.shares.find((share) => share.share.counterparty.id === personId);
        return parte
          ? [
              {
                id: compra.id,
                date: compra.date,
                description: compra.description ?? compra.card.name,
                share: parseMoney(parte.amount),
                total: parseMoney(compra.total),
              },
            ]
          : [];
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  canEditSelectedAccount(): boolean {
    const account = this.selectedAccount();
    return !!account && this.can(permisoParaEditarCuenta(account.type));
  }
  puedeIniciarPrestamo(kind: 'income' | 'expense'): boolean {
    const person = this.tipo() === 'person' ? this.selectedPerson() : undefined;
    if (!person || !this.can(P.movimientos.crear)) return false;
    if (person.kind === 'institution') return kind === 'income' && this.can(P.movimientos.creditos.crear);
    return (
      this.can(P.movimientos.prestamos.crear) &&
      this.can(kind === 'income' ? P.personas.deudas.crear : P.personas.prestamos.crear)
    );
  }

  iniciarPrestamo(kind: 'income' | 'expense'): void {
    const person = this.selectedPerson();
    if (!person || !this.puedeIniciarPrestamo(kind)) return;
    this.store.form.set({
      kind,
      operationType: person.kind === 'institution' ? 'credit' : 'loan',
      counterpartyId: person.id,
    });
  }

  editSelectedPerson(): void {
    const person = this.selectedPerson();
    if (person) this.store.form.set({ kind: 'person', targetId: person.id });
  }
  editSelectedInvestment(): void {
    const investment = this.selectedInvestment();
    if (investment) this.store.form.set({ kind: 'investment', targetId: investment.id });
  }
  registrarOperacion(): void {
    const investment = this.selectedInvestment();
    if (investment) this.store.form.set({ kind: 'investment-operation', targetId: investment.id });
  }
  registrarValorizacion(): void {
    const investment = this.selectedInvestment();
    if (investment) this.store.form.set({ kind: 'investment-valuation', targetId: investment.id });
  }
  puedeIniciarMovimientoDeCuenta(accion: 'compra' | 'avance' | 'cartera'): boolean {
    const cuenta = this.isAccountInspector() && !this.cardPaymentMode() ? this.selectedAccount() : undefined;
    if (!cuenta || !this.can(P.movimientos.crear)) return false;
    if (accion === 'compra') return true;
    if (cuenta.type !== 'credit') return false;
    return (
      accion === 'cartera' || (this.can(P.movimientos.avances.crear) && this.features.enabled('movements.cashAdvance'))
    );
  }

  iniciarMovimientoDeCuenta(accion: 'compra' | 'avance' | 'cartera'): void {
    const cuenta = this.selectedAccount();
    if (!cuenta || !this.puedeIniciarMovimientoDeCuenta(accion)) return;
    this.store.form.set({
      kind: 'expense',
      accountId: cuenta.id,
      operationType: accion === 'avance' ? 'advance' : 'normal',
      ...(accion === 'cartera' ? { cardBucket: CARD_BUCKET.balanceTransfer } : {}),
    });
  }

  editSelectedAccount(): void {
    const account = this.selectedAccount();
    if (!account) return;
    this.store.form.set({ kind: 'account', account });
  }
  puedeDesactivar(): boolean {
    const cuenta = this.selectedAccount();
    if (!cuenta) return false;
    return this.can(cuenta.type === 'credit' ? P.cuentas.tarjetas.editar : P.cuentas.deshabilitar);
  }
  async deactivateAccount(account: Account) {
    const esTarjeta = account.type === 'credit';
    try {
      await this.accountsCommands.desactivar(account);
      this.store.inspector.set(null);
      this.store.data.update((data) => ({
        ...data,
        accounts: data.accounts.filter((item) => item.id !== account.id),
      }));
      this.store.toast.set(
        this.i18n.t(esTarjeta ? 'workspace.messages.cardDeactivated' : 'workspace.messages.accountDeactivated'),
      );
    } catch (error) {
      this.store.toast.set(
        error instanceof Error
          ? error.message
          : this.i18n.t(
              esTarjeta ? 'workspace.messages.cardDeactivateFailed' : 'workspace.messages.accountDeactivateFailed',
            ),
      );
    }
  }
}
