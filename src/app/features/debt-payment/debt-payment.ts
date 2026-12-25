import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormField, FormRoot, form, type FieldTree } from '@angular/forms/signals';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { firstValueFrom } from 'rxjs';
import {
  ObligationsApi,
  type ApiCapitalPrepaymentPreview,
  type ApiDebtPaymentPreview,
} from '@core/api/obligations.api';
import { ApiRequestError, GuardadoParaEnviar } from '@core/http/api-http-client';
import { addMonthsToIso } from '@core/utils/dates';
import { decimalsFor, importeEnBaseMenor, textoDeTasa } from '@core/utils/money';
import type { ApiExchangeRate, ParDeTasa } from '@core/api/exchange-rates.api';
import { precargaDeTasa, TasaDeCambio } from '@core/state/tasa-de-cambio';
import { EstadoDeTasaComponent } from '@shared/tasas';
import { I18nService } from '@core/i18n';
import { AppStore, CAPABILITIES, PeopleCommands } from '@core/state';
import { P } from '@core/modelo';
import { PeopleStore } from '@features/people/people.store';
import { DateFieldComponent } from '@ui/date-field';
import { FieldComponent } from '@ui/field';
import { MontoInputDirective } from '@ui/monto-input';
import { FinAcciones, OverlayComponent } from '@ui/overlay';
import { UiOption, UiSelectComponent } from '@ui/select';
import { buildCategoryOptions } from '@shared/movement-form/movement-category-options.factory';
import { type DatosDeAbono, esquemaDeAbono } from './debt-payment.schema';

@Component({
  selector: 'fin-debt-payment',
  imports: [
    DateFieldComponent,
    EstadoDeTasaComponent,
    FieldComponent,
    FormField,
    FormRoot,
    HlmButton,
    HlmInput,
    MontoInputDirective,
    OverlayComponent,
    FinAcciones,
    UiSelectComponent,
  ],
  providers: [TasaDeCambio],
  templateUrl: './debt-payment.html',
})
export class DebtPaymentComponent {
  private readonly commands = inject(PeopleCommands);
  private readonly people = inject(PeopleStore);
  private readonly api = inject(ObligationsApi);
  private readonly capacidades = inject(CAPABILITIES);
  readonly reducirPlazo = 1 as const;
  readonly reducirCuota = 2 as const;
  readonly modoCapital = signal<1 | 2 | null>(null);
  private intentoDeCapital: { clave: string; id: string } | undefined;
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly error = signal('');
  private readonly tasaDeCambio = inject(TasaDeCambio);
  private ultimoPar: string | null = null;
  readonly debtId = this.store.form()?.targetId ?? '';
  private readonly vencimientoSugerido = this.store.form()?.vencimientoSugerido;
  readonly cuotaSeleccionada = computed(() => {
    const deuda = this.debt();
    if (!deuda) return null;
    const cuota = this.vencimientoSugerido
      ? deuda.cronograma.find((item) => item.fecha === this.vencimientoSugerido)
      : deuda.cronograma.find((item) => item.estado !== 'pagado');
    return cuota?.monto ?? deuda.cuota;
  });
  readonly moraMostrada = computed(() =>
    this.modelo().date === this.store.hoy() ? (this.debt()?.moraEstimada ?? 0) : null,
  );
  readonly importeParaPonerseAlDia = computed(() => {
    const minimo = this.previaDePagoVigente()?.minimumBeforeCapital;
    if (minimo) return Number(minimo.amount);
    if (this.modelo().date !== this.store.hoy()) return null;
    const atrasadas = this.debt()?.cuotasEnMora ?? [];
    if (!atrasadas.length || atrasadas.some((item) => item.pagoEstimado === null)) return null;
    const total = atrasadas.reduce((suma, item) => suma + (item.pagoEstimado ?? 0), 0);
    const escala = 10 ** decimalsFor(this.currency());
    return Math.round(total * escala) / escala;
  });
  usarImporteParaPonerseAlDia(importe: number): void {
    this.modelo.update((modelo) => ({ ...modelo, amount: importe }));
  }
  readonly debt = computed(() => this.people.deudas().find((deuda) => deuda.id === this.debtId));
  readonly currency = computed(() => this.debt()?.moneda ?? this.store.baseCurrency());
  readonly pending = computed(() => this.debt()?.pendiente ?? 0);
  readonly puedeCompararCapital = computed(() => {
    const deuda = this.debt();
    return !!(
      deuda &&
      deuda.direccion === 'owing' &&
      deuda.producto &&
      deuda.totalCuotas &&
      deuda.tasaMensual !== null &&
      (this.necesitaDesgloseDeMora() ? this.excedenteConMora() > 0 : this.montoSuperaLaCuota()) &&
      !deuda.tarjeta &&
      !deuda.saldada
    );
  });
  private readonly comparacion = signal<{
    clave: string;
    resultado?: ApiCapitalPrepaymentPreview;
    error?: boolean;
  } | null>(null);
  private versionDeComparacion = 0;
  readonly comparandoCapital = signal(false);
  readonly puedeElegirCapital = computed(() => {
    const resultado = this.comparacionActual()?.resultado;
    return (
      !!resultado &&
      !!resultado.extraPrincipal &&
      Number(resultado.extraPrincipal.amount) > 0 &&
      this.capacidades.allows(P.movimientos.pagos.crear)
    );
  });
  private readonly previaDePago = signal<{ clave: string; datos: ApiDebtPaymentPreview } | null>(null);
  readonly consultandoPago = signal(false);
  private intentoDePago: { clave: string; id: string } | undefined;
  readonly moraSinCalcular = signal(false);
  readonly necesitaDesgloseDeMora = computed(() => {
    if (this.moraSinCalcular()) return false;
    const deuda = this.debt();
    const fecha = this.modelo().date;
    return !!(
      deuda?.producto &&
      deuda.direccion === 'owing' &&
      !deuda.tarjeta &&
      deuda.tasaMensual !== null &&
      deuda.totalCuotas &&
      deuda.cronograma.some(
        (cuota) =>
          cuota.fecha < fecha &&
          (cuota.pagoQueCompleto ? cuota.pagoQueCompleto.fecha > fecha : cuota.estado !== 'pagado'),
      )
    );
  });
  readonly previaDePagoVigente = computed(() => {
    const previa = this.previaDePago();
    return previa?.clave === this.claveDeComparacion() ? previa.datos : undefined;
  });
  readonly excedenteConMora = computed(() => {
    const previa = this.previaDePagoVigente();
    const excedente = Number(previa?.eligibleCapitalExtra?.amount ?? 0);
    return previa?.warning || !Number.isFinite(excedente) ? 0 : Math.max(0, excedente);
  });
  private readonly claveDeCapital = computed(
    () => this.claveDeComparacion() + '|' + (this.previaDePagoVigente()?.acceptedQuote ?? ''),
  );
  readonly pideInteres = computed(
    () => this.tieneInteresPorCuota() && !this.necesitaDesgloseDeMora() && !this.modoCapitalVigente(),
  );
  readonly limiteDePago = computed(
    () =>
      this.pending() +
      (this.debt()?.moraEstimada ?? 0) +
      (this.pideInteres()
        ? Math.max(0, (this.modelo().interest ?? 0) - (this.debt()?.interesPendienteRegistrado ?? 0))
        : 0),
  );
  private readonly claveDeComparacion = computed(() => `${this.modelo().date}|${this.modelo().amount}`);
  readonly comparacionActual = computed(() => {
    const comparacion = this.comparacion();
    return comparacion?.clave === this.claveDeCapital() ? comparacion : null;
  });
  readonly modoCapitalVigente = computed(() => (this.puedeElegirCapital() ? this.modoCapital() : null));
  fechaProyectada(primera: string, indice: number): string {
    return new Intl.DateTimeFormat(this.store.preferences().locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
      new Date(addMonthsToIso(primera, indice) + 'T12:00:00Z'),
    );
  }
  readonly fechasDelEscenario = computed(() => {
    const previa = this.comparacionActual()?.resultado;
    const modo = this.modoCapitalVigente();
    if (!previa || !modo) return [];
    const duracion =
      modo === this.reducirPlazo ? previa.reduceTerm.remainingPayments : previa.reducePayment.remainingPayments;
    return Array.from({ length: duracion }, (_, indice) => this.fechaProyectada(previa.nextPayment, indice));
  });
  readonly accounts = computed(() =>
    this.store.data().accounts.filter((cuenta) => cuenta.type !== 'credit' && cuenta.currency === this.currency()),
  );
  readonly accountOptions = computed<readonly UiOption[]>(() =>
    this.accounts().map((cuenta) => ({ value: cuenta.id, label: cuenta.name })),
  );
  readonly categoryOptions = computed<readonly UiOption[]>(() => {
    const kind = this.debt()?.direccion === 'owed' ? 'income' : 'expense';
    const permitidas = new Set(buildCategoryOptions(kind, this.store.categories()).map((opcion) => opcion.value));
    return [
      { value: '', label: this.i18n.t('form.actions.select') },
      ...this.store
        .categories()
        .filter((c) => permitidas.has(c.name) && c.isActive && c.type === (kind === 'income' ? 1 : 2))
        .map((c) => ({ value: c.id, label: c.name })),
    ];
  });
  readonly titulo = computed(() =>
    this.i18n.t(this.debt()?.direccion === 'owed' ? 'form.debtPayment.collectionTitle' : 'form.debtPayment.title', {
      name: this.debt()?.persona ?? '',
    }),
  );
  readonly pendingText = computed(() =>
    this.i18n.t('form.debtPayment.hint.pending', {
      amount: this.store.money(this.pending(), this.currency()),
    }),
  );
  readonly modelo = signal<DatosDeAbono>({
    date: this.store.hoy(),
    amount: this.montoInicial(),
    interest: this.interesInicial(),
    account: this.cuentaInicial(),
    note: this.store.form()?.importeSugerido && this.debt()?.persona ? this.titulo() : '',
    category: '',
    exchangeRate: null,
    exchangeRatePrefilled: false,
    exchangeRateDate: '',
  });
  readonly monedaBase = computed(() => this.store.baseCurrency());
  readonly necesitaTasa = computed(() => this.currency() !== this.monedaBase());
  private readonly parDeTasa = computed<ParDeTasa | null>(() => {
    const fecha = this.modelo().date;
    return this.necesitaTasa() && fecha ? { from: this.currency(), to: this.monedaBase(), date: fecha } : null;
  });
  private readonly consultarTasa = effect(() => {
    const par = this.parDeTasa();
    untracked(() => {
      const clave = par ? `${par.from}/${par.to}/${par.date}` : null;
      if (this.ultimoPar !== clave) {
        this.ultimoPar = clave;
        this.modelo.update((m) => ({
          ...m,
          exchangeRate: null,
          exchangeRateExact: undefined,
          exchangeRatePrefilled: false,
          exchangeRateDate: par?.date ?? '',
        }));
      }
      this.tasaDeCambio.consultar(par);
    });
  });
  private readonly precargarTasa = effect(() => {
    const consulta = this.tasaDeCambio.consulta();
    untracked(() => {
      const par = this.parDeTasa();
      if (
        !par ||
        consulta.fase === 'inactiva' ||
        consulta.par.date !== par.date ||
        consulta.par.from !== par.from ||
        consulta.par.to !== par.to
      )
        return;
      const precarga = precargaDeTasa(this.modelo(), consulta);
      if (!precarga) return;
      this.modelo.update((m) => ({
        ...m,
        ...precarga,
        exchangeRatePrefilled: !!precarga.exchangeRatePrefilled,
        exchangeRateDate: par.date,
      }));
    });
  });
  actualizarTasa(valor: string): void {
    const numero = valor === '' ? null : Number(valor);
    this.modelo.update((m) => ({
      ...m,
      exchangeRate: numero,
      exchangeRateExact: valor || undefined,
      exchangeRatePrefilled: false,
      exchangeRateDate: m.date,
    }));
  }
  usarCorreccion(corregida: ApiExchangeRate): void {
    const par = this.parDeTasa();
    if (!par || corregida.from !== par.from || corregida.to !== par.to) return;
    this.modelo.update((m) => ({
      ...m,
      exchangeRate: Number(corregida.rate),
      exchangeRateExact: corregida.rate,
      exchangeRatePrefilled: false,
      exchangeRateDate: par.date,
    }));
  }
  readonly tasaValida = computed(() => {
    if (!this.necesitaTasa()) return true;
    const { exchangeRate, exchangeRateExact, exchangeRateDate, date } = this.modelo();
    if (!exchangeRate || !Number.isFinite(exchangeRate) || exchangeRate <= 0 || exchangeRateDate !== date) return false;
    const texto = textoDeTasa(exchangeRate, exchangeRateExact);
    return /^\d+(?:\.\d{1,12})?$/.test(texto);
  });
  readonly equivalenteEnBase = computed(() => {
    if (!this.necesitaTasa() || !this.tasaValida()) return null;
    const m = this.modelo();
    const menor = importeEnBaseMenor(
      Number(m.amount),
      this.currency(),
      this.monedaBase(),
      m.exchangeRate,
      m.exchangeRateExact,
    );
    if (menor === null || menor <= 0n || menor > BigInt(Number.MAX_SAFE_INTEGER)) return null;
    return this.store.money(Number(menor) / 10 ** decimalsFor(this.monedaBase()), this.monedaBase());
  });
  readonly montoSuperaLaCuota = computed(() => {
    const cuota = this.store.form()?.importeSugerido ?? this.debt()?.cuota;
    const monto = this.modelo().amount;
    if (cuota == null || cuota <= 0 || !monto) return false;
    const escala = 10 ** decimalsFor(this.currency());
    return (
      Math.round(monto * escala) > Math.round(cuota * escala) &&
      Math.round(monto * escala) <= Math.round(this.pending() * escala)
    );
  });
  readonly cuentaElegida = computed(() => this.accounts().find((cuenta) => cuenta.id === this.modelo().account));
  readonly saldoDisponibleDeCuenta = computed(() => {
    const cuenta = this.cuentaElegida();
    return cuenta && !this.store.saldosNoConfirmados() ? this.store.balance(cuenta) : null;
  });
  readonly sinFondos = computed(() => {
    const deuda = this.debt();
    const { amount } = this.modelo();
    const saldo = this.saldoDisponibleDeCuenta();
    if (!deuda || deuda.direccion !== 'owing' || !amount || amount <= 0 || saldo === null) return false;
    const escala = 10 ** decimalsFor(this.currency());
    return Math.round(amount * escala) > Math.round(saldo * escala);
  });
  readonly errorDeMonto = computed(() =>
    this.sinFondos() ? this.i18n.t('form.debtPayment.error.insufficientFunds') : this.mensaje(this.formulario.amount),
  );
  readonly formulario = form(
    this.modelo,
    esquemaDeAbono(
      () => this.limiteDePago(),
      (clave) => this.i18n.t(clave),
      () => this.sinFondos(),
      () => this.necesitaTasa(),
      () => this.tasaValida(),
    ),
    { name: 'abono-de-deuda', submission: { action: async () => this.save() } },
  );

  async compararCapital(): Promise<void> {
    const deuda = this.debt();
    const { date, amount } = this.modelo();
    if (!deuda || !this.puedeCompararCapital() || !amount || !date) return;
    const version = ++this.versionDeComparacion;
    const clave = this.claveDeCapital();
    const valeDeMora = this.previaDePagoVigente()?.acceptedQuote;
    this.comparacion.set(null);
    this.modoCapital.set(null);
    this.comparandoCapital.set(true);
    try {
      const resultado = await firstValueFrom(
        this.api.previsualizarAbonoCapital(
          deuda.id,
          date,
          { amount: String(amount), currency: deuda.moneda },
          true,
          valeDeMora,
        ),
      );
      if (version === this.versionDeComparacion) this.comparacion.set({ clave, resultado });
    } catch {
      if (version === this.versionDeComparacion) this.comparacion.set({ clave, error: true });
    } finally {
      if (version === this.versionDeComparacion) this.comparandoCapital.set(false);
    }
  }

  mensaje(campo: FieldTree<unknown>): string {
    const estado = campo();
    return estado.touched() ? (estado.errors()[0]?.message ?? '') : '';
  }

  async save(): Promise<void> {
    if (this.sinFondos()) {
      this.formulario.amount().markAsTouched();
      return;
    }
    const datos = this.modelo();
    const deuda = this.debt();
    try {
      this.error.set('');
      if (!deuda) throw new Error(this.i18n.t('form.error.notFound'));
      if (this.consultandoPago() || this.comparandoCapital()) return;
      if (this.necesitaTasa() && (!this.tasaValida() || !this.equivalenteEnBase())) {
        this.formulario.exchangeRate().markAsTouched();
        throw new Error(this.i18n.t('form.exchangeRate.error.invalidRate'));
      }
      const tasa = this.necesitaTasa()
        ? { rate: textoDeTasa(datos.exchangeRate!, datos.exchangeRateExact), rateAsOf: datos.date }
        : undefined;
      const requierePrevia = this.necesitaDesgloseDeMora();
      const previa = requierePrevia ? this.previaDePagoVigente() : undefined;
      if (requierePrevia && !previa) {
        if (!datos.amount || !datos.date) return;
        const clave = this.claveDeComparacion();
        this.consultandoPago.set(true);
        try {
          const resultado = await firstValueFrom(
            this.api.previsualizarPago(deuda.id, datos.date, {
              amount: String(datos.amount),
              currency: deuda.moneda,
            }),
          );
          if (!resultado.acceptedQuote) throw new Error(this.i18n.t('form.debtPayment.preview.error'));
          if (this.claveDeComparacion() === clave) {
            this.previaDePago.set({ clave, datos: resultado });
            if (this.puedeCompararCapital()) void this.compararCapital();
          }
        } catch (error) {
          if (!(error instanceof ApiRequestError) || error.status !== 400 || !this.tieneInteresPorCuota()) throw error;
          this.moraSinCalcular.set(true);
          this.modelo.update((modelo) => ({ ...modelo, interest: modelo.interest ?? 0 }));
        } finally {
          this.consultandoPago.set(false);
        }
        return;
      }
      const modo = this.modoCapitalVigente();
      const resultado = this.comparacionActual()?.resultado;
      if (modo && (!resultado || !this.puedeElegirCapital()))
        throw new Error(this.i18n.t('form.debtPayment.preview.error'));
      const capitalPrepayment =
        modo && resultado
          ? { mode: modo, expectedPrincipal: resultado.outstandingPrincipal, includeRegularPayment: true }
          : undefined;
      if (capitalPrepayment) {
        const clave = JSON.stringify([
          deuda.id,
          datos.date,
          datos.amount,
          datos.account,
          datos.note,
          datos.category,
          tasa,
          capitalPrepayment,
        ]);
        if (this.intentoDeCapital?.clave !== clave) this.intentoDeCapital = { clave, id: crypto.randomUUID() };
      }
      const clave = JSON.stringify([deuda.id, datos, previa?.acceptedQuote, capitalPrepayment, tasa]);
      if (this.intentoDePago?.clave !== clave) this.intentoDePago = { clave, id: crypto.randomUUID() };
      const plan = this.store.form()?.ejecucionPlan;
      if (plan && (plan.tipo !== 'abono' || plan.moneda !== deuda.moneda))
        throw new Error('Selecciona la obligación en la moneda del plan.');
      const movimientoId = await this.commands.abonarDeuda({
        obligationId: deuda.id,
        date: datos.date,
        amount: Number(datos.amount),
        currency: deuda.moneda,
        accountId: datos.account,
        ...(this.pideInteres() && datos.interest !== null ? { interest: Number(datos.interest) } : {}),
        note: datos.note,
        ...(datos.category ? { categoryId: datos.category } : {}),
        idempotencyKey: this.intentoDePago.id,
        ...(tasa ?? {}),
        ...(capitalPrepayment ? { capitalPrepayment, idempotencyKey: this.intentoDeCapital?.id } : {}),
        ...(previa?.acceptedQuote
          ? { lateInterestQuote: previa.acceptedQuote, idempotencyKey: this.intentoDePago?.id }
          : {}),
        ...(plan ? { idempotencyKey: plan.clave } : {}),
      });
      this.people.recargar();
      this.store.form.set(null);
      this.store.toast.set(this.i18n.t('toast.debtPayment.created'));
      if (plan) await plan.alGuardar(movimientoId);
    } catch (error) {
      if (error instanceof GuardadoParaEnviar) {
        this.store.form.set(null);
        this.store.toast.set(error.message);
        return;
      }
      this.error.set(error instanceof Error ? error.message : this.i18n.t('form.debtPayment.error.saveFailed'));
    }
  }

  private montoInicial(): number | null {
    const deuda = this.debt();
    if (!deuda) return null;
    return (
      Math.min(
        this.store.form()?.importeSugerido ?? deuda.cuota ?? deuda.pendiente,
        deuda.pendiente + (deuda.moraEstimada ?? 0) + this.interesPorCausar(),
      ) || null
    );
  }

  private tieneInteresPorCuota(): boolean {
    const deuda = this.debt();
    return !!deuda && deuda.producto !== null && !deuda.tarjeta && (deuda.tasaMensual ?? 0) > 0;
  }

  private interesPorCausar(): number {
    const deuda = this.debt();
    if (!deuda || !this.tieneInteresPorCuota() || deuda.interesPendienteRegistrado) return 0;
    const mes = this.store.hoy().slice(0, 7);
    if (deuda.abonos.some((abono) => abono.interes && abono.fecha.startsWith(mes))) return 0;
    const escala = 10 ** decimalsFor(deuda.moneda);
    return Math.round((deuda.pendiente * (deuda.tasaMensual ?? 0) * escala) / 100) / escala;
  }

  private interesInicial(): number | null {
    if (!this.tieneInteresPorCuota()) return null;
    return Math.min(this.debt()?.interesPendienteRegistrado || this.interesPorCausar(), this.montoInicial() ?? 0);
  }

  private cuentaInicial(): string {
    const cuentas = this.accounts();
    return (cuentas.find((cuenta) => cuenta.isDefault) ?? cuentas[0])?.id ?? '';
  }
}
