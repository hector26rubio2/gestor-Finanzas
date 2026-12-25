import { mensualDesdeAnual } from '@core/utils/tasas';
import { usoDeCredito } from '../../../features/accounts/dominio/uso-de-credito';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, Subject, takeUntil } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FinanceApiClient, claveDeConcepto } from '@core/api';
import type { ApiInvestmentOperation, ApiSharedPurchase, ApiSettlement, ApiValuation } from '@core/api';
import { parseMoney } from '@core/utils';
import { ApiRequestError, erroresPorCampo } from '@core/http/api-http-client';
import { fechaDeReverso, formatDateTimeLong } from '@core/utils/dates';
import { I18nService } from '@core/i18n';
import { CompromisosService, type Compromiso } from '@core/compromisos';
import { P } from '@core/modelo';
import { toMovement } from '@core/modelo/mappers/movements.mapper';
import { permisoParaEditarCuenta } from '@features/account-form';
import { PeopleStore } from '@features/people';
import { montoConSigno } from '@core/state';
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
import { SIN_DATO, fechaCompleta, variacionDeInversion } from '@shared/utils';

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
  readonly montoReciente = (m: Movement) => montoConSigno(m, (valor) => this.money(valor), 'flujo');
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
  fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.store.preferences().locale);
  }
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
    return this.fechaVisible(iso);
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
  duplicarSeleccionado(): void {
    const m = this.selectedMovement();
    if (m) this.store.open(m.kind, m.accountId, { ...m, id: '' });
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
  readonly confirmDescription = computed(() => {
    const pending = this.pendingConfirm();
    if (pending?.kind === 'deactivateAccount') {
      const saldo = this.store.balance(pending.account);
      if (saldo)
        return this.i18n.t('workspace.confirm.deactivateAccount.withBalance', {
          saldo: this.money(saldo, pending.account.currency),
        });
    }
    return this.i18n.t(`${this.confirmPrefix()}.description`);
  });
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
  readonly repartoEnCurso = signal<string | null>(null);
  private readonly resultadoDeReparto = signal<{ id: string; mensaje: string; error: boolean } | null>(null);
  readonly avisoDeReparto = computed(() => {
    const resultado = this.resultadoDeReparto();
    return resultado?.id === this.selectedMovement()?.id ? resultado : null;
  });
  readonly canShareSelected = computed(() => {
    const movimiento = this.selectedMovement();
    return (
      !!movimiento &&
      this.movementCommands.puedeCompartir(movimiento) &&
      !(this.avisoDeReparto() && !this.avisoDeReparto()?.error)
    );
  });

  async shareSelected() {
    const movement = this.selectedMovement();
    if (!movement || !this.canShareSelected() || this.repartoEnCurso()) return;
    this.resultadoDeReparto.set(null);
    this.repartoEnCurso.set(movement.id);
    try {
      const resultado = await this.movementCommands.compartir(movement);
      const mensaje = this.i18n.t(
        resultado === 'yaRegistrada'
          ? 'workspace.messages.sharedPurchaseAlreadyRegistered'
          : 'workspace.messages.sharedPurchase',
      );
      this.resultadoDeReparto.set({ id: movement.id, mensaje, error: false });
      this.store.toast.set(mensaje);
    } catch (error) {
      const detalle = Object.values(erroresPorCampo(error)).join(' ');
      const mensaje =
        detalle ||
        (error instanceof ApiRequestError && error.status < 500
          ? error.message
          : this.i18n.t('workspace.messages.sharedPurchaseFailed'));
      this.resultadoDeReparto.set({ id: movement.id, mensaje, error: true });
      this.store.toast.set(mensaje);
    } finally {
      this.repartoEnCurso.set(null);
    }
  }
  private readonly solicitudLiquidacion = signal<{
    personId: string;
    name: string;
    hoy: string;
    currency: string;
    userId: string | undefined;
    orgId: string | undefined;
  } | null>(null);
  readonly liquidando = signal(false);
  readonly confirmacionLiquidacion = computed(() => {
    const solicitud = this.solicitudLiquidacion();
    return solicitud &&
      this.tipo() === 'person' &&
      this.selectedPerson()?.id === solicitud.personId &&
      solicitud.userId === this.store.user()?.id &&
      solicitud.orgId === this.store.organization()?.id &&
      solicitud.currency === this.store.baseCurrency() &&
      this.can(P.personas.liquidaciones.crear)
      ? solicitud
      : null;
  });

  private readonly limpiarConfirmacionLiquidacion = effect(() => {
    if (this.solicitudLiquidacion() && !this.confirmacionLiquidacion()) this.solicitudLiquidacion.set(null);
  });

  pedirLiquidacion(): void {
    const person = this.selectedPerson();
    if (
      this.tipo() !== 'person' ||
      !person ||
      !this.store.user()?.id ||
      !this.store.organization()?.id ||
      this.liquidando() ||
      !this.can(P.personas.liquidaciones.crear)
    )
      return;
    this.solicitudLiquidacion.set({
      personId: person.id,
      name: person.name,
      hoy: this.store.hoy(),
      currency: this.store.baseCurrency(),
      userId: this.store.user()?.id,
      orgId: this.store.organization()?.id,
    });
  }

  cancelarLiquidacion(): void {
    this.solicitudLiquidacion.set(null);
  }

  async issueSelectedSettlement() {
    const solicitud = this.confirmacionLiquidacion();
    if (!solicitud || this.liquidando()) return;
    this.cancelarLiquidacion();
    this.liquidando.set(true);
    const vigente = () =>
      this.tipo() === 'person' &&
      this.selectedPerson()?.id === solicitud.personId &&
      this.store.user()?.id === solicitud.userId &&
      this.store.organization()?.id === solicitud.orgId;
    try {
      const emitida = await this.peopleCommands.liquidar(solicitud.personId, solicitud.hoy);
      if (!vigente()) return;
      this.store.toast.set(this.i18n.t('workspace.messages.settlementIssued', { name: solicitud.name }));
      if (this.can(P.personas.liquidaciones.listar) && this.features.enabled('people.history'))
        this.personSettlements.update((liquidaciones) => [
          emitida,
          ...(liquidaciones ?? []).filter((l) => l.id !== emitida.id),
        ]);
    } catch (error) {
      if (vigente())
        this.store.toast.set(
          error instanceof Error ? error.message : this.i18n.t('workspace.messages.settlementFailed'),
        );
    } finally {
      this.liquidando.set(false);
    }
  }
  private readonly solicitudAnulacion = signal<{
    id: string;
    personId: string;
    userId: string;
    orgId: string;
  } | null>(null);
  readonly motivoAnulacion = signal('');
  readonly anulandoLiquidacion = signal(false);
  readonly errorAnulacion = signal('');
  readonly puedeAnularLiquidacion = computed(
    () =>
      this.can(P.personas.liquidaciones.listar) &&
      this.can(P.personas.liquidaciones.deshabilitar) &&
      this.features.enabled('people.history'),
  );
  readonly confirmacionAnulacion = computed(() => {
    const s = this.solicitudAnulacion();
    if (
      !s ||
      !this.puedeAnularLiquidacion() ||
      this.tipo() !== 'person' ||
      this.selectedPerson()?.id !== s.personId ||
      this.store.user()?.id !== s.userId ||
      this.store.organization()?.id !== s.orgId
    )
      return null;
    return this.personSettlements()?.some((l) => l.id === s.id && !l.cancelledAt) ? s : null;
  });
  private readonly limpiarConfirmacionAnulacion = effect(() => {
    if (this.solicitudAnulacion() && !this.confirmacionAnulacion()) this.descartarAnulacion();
  });

  fechaDeLiquidacion(iso: string): string {
    return formatDateTimeLong(iso, this.store.preferences().locale);
  }

  pedirAnulacion(liquidacion: ApiSettlement): void {
    const userId = this.store.user()?.id;
    const orgId = this.store.organization()?.id;
    const personId = this.selectedPerson()?.id;
    if (
      !userId ||
      !orgId ||
      !personId ||
      this.tipo() !== 'person' ||
      this.anulandoLiquidacion() ||
      !this.puedeAnularLiquidacion() ||
      liquidacion.cancelledAt ||
      liquidacion.counterparty.id !== personId ||
      !this.personSettlements()?.some((l) => l.id === liquidacion.id && !l.cancelledAt)
    )
      return;
    this.motivoAnulacion.set('');
    this.errorAnulacion.set('');
    this.solicitudAnulacion.set({ id: liquidacion.id, personId, userId, orgId });
  }
  descartarAnulacion(): void {
    this.solicitudAnulacion.set(null);
    this.motivoAnulacion.set('');
    this.errorAnulacion.set('');
  }
  async anularLiquidacion(): Promise<void> {
    const solicitud = this.confirmacionAnulacion();
    const motivo = this.motivoAnulacion().trim();
    if (!solicitud || this.anulandoLiquidacion() || !motivo || motivo.length > 500) return;
    this.anulandoLiquidacion.set(true);
    this.errorAnulacion.set('');
    const vigente = () =>
      this.tipo() === 'person' &&
      this.selectedPerson()?.id === solicitud.personId &&
      this.store.user()?.id === solicitud.userId &&
      this.store.organization()?.id === solicitud.orgId &&
      this.puedeAnularLiquidacion();
    try {
      const liquidacion = await firstValueFrom(this.api.cancelSettlement(solicitud.id, motivo));
      if (!vigente()) return;
      if (
        liquidacion.id !== solicitud.id ||
        liquidacion.counterparty.id !== solicitud.personId ||
        !liquidacion.cancelledAt
      )
        throw new Error(this.i18n.t('workspace.person.settlements.cancelFailed'));
      this.personSettlements.update((actuales) =>
        (actuales ?? []).map((l) => (l.id === liquidacion.id ? liquidacion : l)),
      );
      this.descartarAnulacion();
      this.people.recargar();
      this.store.toast.set(this.i18n.t('workspace.messages.settlementCancelled'));
    } catch (error) {
      if (vigente())
        this.errorAnulacion.set(
          error instanceof ApiRequestError ? error.message : this.i18n.t('workspace.person.settlements.cancelFailed'),
        );
    } finally {
      this.anulandoLiquidacion.set(false);
    }
  }

  readonly personPurchases = signal<
    readonly { id: string; date: string; description: string; share: number; total: number; reversed: boolean }[] | null
  >(null);
  readonly personSettlements = signal<readonly ApiSettlement[] | null>(null);
  private readonly idDePersonaInspeccionada = computed(() =>
    this.store.inspector()?.type === 'person' ? this.selectedPerson()?.id : undefined,
  );
  private readonly cancelarHistorial = new Subject<void>();
  private readonly cargaDePersona = effect(() => {
    const id = this.idDePersonaInspeccionada();
    this.store.user();
    this.store.organization();
    this.features.enabled('people.history');
    this.can(P.personas.liquidaciones.listar);
    this.can(P.personas.compras.listar);
    untracked(() => void this.cargarHistorialDePersona(id ?? null));
  });

  private numeroHistorialPersona = 0;

  private async cargarHistorialDePersona(personId: string | null): Promise<void> {
    const numero = ++this.numeroHistorialPersona;
    this.cancelarHistorial.next();
    const usuario = this.store.user()?.id;
    const organizacion = this.store.organization()?.id;
    this.personPurchases.set(null);
    this.personSettlements.set(null);
    if (!personId || !this.features.enabled('people.history')) return;
    const vigente = () =>
      numero === this.numeroHistorialPersona &&
      this.selectedPerson()?.id === personId &&
      usuario === this.store.user()?.id &&
      organizacion === this.store.organization()?.id &&
      this.features.enabled('people.history') &&
      this.can(P.personas.liquidaciones.listar);
    const [compras, liquidaciones] = await Promise.allSettled([
      this.can(P.personas.compras.listar)
        ? firstValueFrom(
            this.api.sharedPurchases().pipe(takeUntil(this.cancelarHistorial), takeUntilDestroyed(this.destruccion)),
          )
        : Promise.resolve(null),
      vigente()
        ? firstValueFrom(
            this.api
              .settlements(personId, vigente)
              .pipe(takeUntil(this.cancelarHistorial), takeUntilDestroyed(this.destruccion)),
          )
        : Promise.resolve(null),
    ]);
    if (
      numero !== this.numeroHistorialPersona ||
      this.selectedPerson()?.id !== personId ||
      usuario !== this.store.user()?.id ||
      organizacion !== this.store.organization()?.id
    )
      return;
    if (
      compras.status === 'fulfilled' &&
      compras.value &&
      this.can(P.personas.compras.listar) &&
      this.features.enabled('people.history')
    )
      this.personPurchases.set(this.comprasDe(personId, compras.value));
    if (
      liquidaciones.status === 'fulfilled' &&
      liquidaciones.value &&
      this.can(P.personas.liquidaciones.listar) &&
      this.features.enabled('people.history')
    )
      this.personSettlements.update((actuales) => {
        const porId = new Map((actuales ?? []).map((l) => [l.id, l]));
        for (const liquidacion of liquidaciones.value!)
          if (
            liquidacion.counterparty.id === personId &&
            (!porId.get(liquidacion.id)?.cancelledAt || liquidacion.cancelledAt)
          )
            porId.set(liquidacion.id, liquidacion);
        return [...porId.values()].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
      });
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
                reversed: !!compra.reversedBy,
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
    if (!person || person.isActive === false || !this.can(P.movimientos.crear)) return false;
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

  private readonly cambioDeEstadoPersona = signal<{
    personId: string;
    userId: string;
    orgId: string;
    activar: boolean;
  } | null>(null);
  readonly cambiandoEstadoPersona = signal(false);
  readonly confirmacionEstadoPersona = computed(() => {
    const solicitud = this.cambioDeEstadoPersona();
    return solicitud && this.cambioVigente(solicitud) ? solicitud : null;
  });
  private readonly limpiarEstadoPersona = effect(() => {
    if (this.cambioDeEstadoPersona() && !this.confirmacionEstadoPersona()) this.cambioDeEstadoPersona.set(null);
  });
  private cambioVigente(solicitud: { personId: string; userId: string; orgId: string }): boolean {
    return (
      this.tipo() === 'person' &&
      this.selectedPerson()?.id === solicitud.personId &&
      this.store.user()?.id === solicitud.userId &&
      this.store.organization()?.id === solicitud.orgId &&
      this.can(P.personas.editar)
    );
  }
  private readonly rechazoDeArchivo = signal<{ id: string; mensaje: string } | null>(null);
  readonly avisoDeArchivo = computed(() => {
    const rechazo = this.rechazoDeArchivo();
    const elegida = this.tipo() === 'person' ? this.selectedPerson()?.id : this.selectedInvestment()?.id;
    return rechazo?.id === elegida ? rechazo?.mensaje : undefined;
  });
  pedirCambioEstadoPersona(): void {
    const persona = this.selectedPerson(),
      userId = this.store.user()?.id,
      orgId = this.store.organization()?.id;
    if (!persona || !userId || !orgId || !this.can(P.personas.editar) || this.cambiandoEstadoPersona()) return;
    this.cambioDeEstadoPersona.set({ personId: persona.id, userId, orgId, activar: persona.isActive === false });
  }
  cancelarEstadoPersona(): void {
    this.cambioDeEstadoPersona.set(null);
  }
  async confirmarEstadoPersona(): Promise<void> {
    const solicitud = this.confirmacionEstadoPersona();
    if (!solicitud || this.cambiandoEstadoPersona()) return;
    this.cancelarEstadoPersona();
    this.rechazoDeArchivo.set(null);
    this.cambiandoEstadoPersona.set(true);
    const vigente = () => this.cambioVigente(solicitud);
    try {
      if ((await this.peopleCommands.cambiarEstado(solicitud.personId, solicitud.activar, vigente)) && vigente()) {
        this.people.recargar();
        this.store.toast.set(this.i18n.t('people.archive.updated'));
      }
    } catch (error) {
      if (vigente())
        this.rechazoDeArchivo.set({
          id: solicitud.personId,
          mensaje: error instanceof ApiRequestError ? error.message : this.i18n.t('people.archive.error'),
        });
    } finally {
      this.cambiandoEstadoPersona.set(false);
    }
  }

  private readonly cambioEstadoInversion = signal<{ id: string; user: string; org: string; activar: boolean } | null>(
    null,
  );
  readonly cambiandoEstadoInversion = signal(false);
  readonly confirmacionEstadoInversion = computed(() => {
    const s = this.cambioEstadoInversion();
    return s && this.inversionVigente(s) ? s : null;
  });
  private readonly limpiarEstadoInversion = effect(() => {
    if (this.cambioEstadoInversion() && !this.confirmacionEstadoInversion()) this.cambioEstadoInversion.set(null);
  });
  private inversionVigente(s: { id: string; user: string; org: string }): boolean {
    return (
      this.tipo() === 'investment' &&
      this.selectedInvestment()?.id === s.id &&
      this.store.user()?.id === s.user &&
      this.store.organization()?.id === s.org &&
      this.can(P.patrimonio.inversiones.editar)
    );
  }
  pedirEstadoInversion(): void {
    const inversion = this.selectedInvestment(),
      user = this.store.user()?.id,
      org = this.store.organization()?.id;
    if (inversion && user && org && this.can(P.patrimonio.inversiones.editar))
      this.cambioEstadoInversion.set({ id: inversion.id, user, org, activar: inversion.isActive === false });
  }
  cancelarEstadoInversion(): void {
    this.cambioEstadoInversion.set(null);
  }
  async confirmarEstadoInversion(): Promise<void> {
    const s = this.confirmacionEstadoInversion();
    if (!s || this.cambiandoEstadoInversion()) return;
    this.cancelarEstadoInversion();
    this.rechazoDeArchivo.set(null);
    this.cambiandoEstadoInversion.set(true);
    try {
      const remota = (await firstValueFrom(this.api.investments())).find((i) => i.id === s.id);
      if (!remota || !this.inversionVigente(s)) return;
      const actual = await firstValueFrom(
        this.api.updateInvestment(s.id, {
          name: remota.name,
          instrumentType: remota.instrumentType,
          risk: remota.risk ?? 2,
          symbol: remota.symbol ?? null,
          isActive: s.activar,
        }),
      );
      if (!this.inversionVigente(s)) return;
      if (actual.id !== s.id || actual.isActive !== s.activar) throw new Error(this.i18n.t('portfolio.archive.error'));
      this.store.data.update((data) => ({
        ...data,
        investments: data.investments.map((i) => (i.id === s.id ? { ...i, isActive: s.activar } : i)),
      }));
      this.store.toast.set(this.i18n.t('toast.investment.updated', { name: remota.name }));
    } catch (error) {
      if (this.inversionVigente(s))
        this.rechazoDeArchivo.set({
          id: s.id,
          mensaje: error instanceof ApiRequestError ? error.message : this.i18n.t('portfolio.archive.error'),
        });
    } finally {
      this.cambiandoEstadoInversion.set(false);
    }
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
      (accion === 'cartera' &&
        this.can(P.movimientos.creditos.crear) &&
        (this.can(P.movimientos.pagos.crear) || this.can(P.movimientos.prestamos.crear))) ||
      (accion === 'avance' && this.can(P.movimientos.avances.crear) && this.features.enabled('movements.cashAdvance'))
    );
  }

  iniciarMovimientoDeCuenta(accion: 'compra' | 'avance' | 'cartera'): void {
    const cuenta = this.selectedAccount();
    if (!cuenta || !this.puedeIniciarMovimientoDeCuenta(accion)) return;
    if (accion === 'cartera') {
      this.store.form.set({ kind: 'balance-transfer', accountId: cuenta.id });
      return;
    }
    this.store.form.set({
      kind: 'expense',
      accountId: cuenta.id,
      operationType: accion === 'avance' ? 'advance' : 'normal',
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
