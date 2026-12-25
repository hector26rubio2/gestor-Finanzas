import { traerMovimientosFiltrados } from '@shared/historia/movimientos-del-periodo';
import { computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  FinanceApiClient,
  ApiWritesBus,
  CARD_BUCKET,
  PRIORIDAD_EN_DOLARES,
  PRIORIDAD_EN_PESOS,
  claveDeConcepto,
  completarPrioridad,
} from '@core/api';
import { decimalsFor, isForeignCurrency, parseMoney, sumBy } from '@core/utils';
import { importeEnBaseMenor } from '@core/utils/money';
import { AsyncActionService } from '@core/utils/async-action.service';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import { CashFlow, MovementKind } from '@core/utils/movement-kinds';
import type { Account, Movement } from '@core/state';
import { AppStore, MovementCommands } from '@core/state';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
import type { CampoDeTasa } from '@core/state/tasa-de-cambio';
import {
  aplicarAbono,
  comprasPendientes,
  ordenDeAbono,
  saldosPorConcepto,
  type CompraPendiente,
} from '@shared/tarjetas';

const sumarCentavos = <T>(filas: readonly T[], importe: (fila: T) => number): number =>
  filas.reduce((centavos, fila) => centavos + Math.round(importe(fila) * 100), 0) / 100;

interface CambioDeCompra {
  moneda: string;
  importe: string;
  tasa: string;
  fecha: string;
}

interface ApiCardStatus {
  debt: { amount: string; currency: string };
  availableCredit: { amount: string; currency: string };
  minimumPayment: { amount: string; currency: string };
  creditBalance?: { amount: string; currency: string } | null;
  currentPeriod: { range: { start: string; end: string }; statementDate: string; dueDate: string };
}

export class InspectorCard {
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly escrituras = inject(ApiWritesBus);
  private readonly movementCommands = inject(MovementCommands);
  private readonly acciones = inject(AsyncActionService);

  constructor(private readonly tarjeta: () => Account | undefined) {}

  readonly cardPaymentAmount = signal(0);
  private montoSugerido = 0;
  private sugerirMonto(monto: number): void {
    this.montoSugerido = monto;
    this.cardPaymentAmount.set(monto);
  }
  private readonly prepararAbonoDePlan = effect(() => {
    const plan = this.store.abonoDesdePlan();
    if (!plan) return;
    if (!this.store.cardPaymentMode()) {
      this.store.abonoDesdePlan.set(null);
      return;
    }
    if (this.tarjeta()?.id === plan.tarjetaId) this.sugerirMonto(plan.montoSugerido);
  });
  private tarjetaSugerida: string | undefined;
  private readonly sugerirDeuda = effect(() => {
    const estado = this.estadoDeTarjeta();
    const tarjetaId = this.tarjeta()?.id;
    if (this.store.abonoDesdePlan()) return;
    if (tarjetaId !== this.tarjetaSugerida) {
      this.tarjetaSugerida = tarjetaId;
      this.sugerirMonto(0);
    }
    if (!estado) return;
    const deuda = estado.debt.currency === this.monedaDelAbono() ? Math.max(0, parseMoney(estado.debt)) : 0;
    if (untracked(this.cardPaymentAmount) === this.montoSugerido) this.sugerirMonto(deuda);
  });
  readonly cuentaDeOrigen = signal('');
  readonly montoDeOrigen = signal(0);
  readonly campoTasaDeOrigen = signal<CampoDeTasa>({ exchangeRate: null });
  readonly monedaBaseDelAbono = this.store.baseCurrency;
  readonly fechaDelAbono = () => this.store.hoy();
  readonly monedaDelAbono = computed(() => this.tarjeta()?.currency ?? this.monedaBaseDelAbono());
  readonly requiereTasaDeAbono = computed(() => this.monedaDelAbono() !== this.monedaBaseDelAbono());
  readonly campoTasaDeAbono = signal<CampoDeTasa>({ exchangeRate: null });
  readonly tasaDeAbonoValida = computed(
    () =>
      !this.requiereTasaDeAbono() ||
      (Number.isFinite(this.campoTasaDeAbono().exchangeRate) && Number(this.campoTasaDeAbono().exchangeRate) > 0),
  );
  prepararTasaDeAbono(): void {
    this.campoTasaDeAbono.set({ exchangeRate: null });
    this.campoTasaDeOrigen.set({ exchangeRate: null });
    this.montoDeOrigen.set(0);
    if (this.requiereTasaDeAbono() && !this.store.abonoDesdePlan()) this.cardPaymentAmount.set(0);
  }
  moneyAbono(valor: number): string {
    return this.store.money(valor, this.monedaDelAbono());
  }
  readonly cuentasDeOrigen = computed(() => this.store.data().accounts.filter((a) => a.type !== 'credit'));
  readonly cuentaOrigenSeleccionada = computed(() =>
    this.cuentasDeOrigen().find((c) => c.id === this.cuentaDeOrigen()),
  );
  readonly monedaDeOrigen = computed(() => this.cuentaOrigenSeleccionada()?.currency ?? this.monedaDelAbono());
  readonly abonoCruzado = computed(() => this.monedaDeOrigen() !== this.monedaDelAbono());
  readonly requiereTasaDeOrigen = computed(
    () => this.abonoCruzado() && this.monedaDeOrigen() !== this.monedaBaseDelAbono(),
  );
  readonly tasaDeOrigenValida = computed(
    () =>
      !this.requiereTasaDeOrigen() ||
      (Number.isFinite(this.campoTasaDeOrigen().exchangeRate) && Number(this.campoTasaDeOrigen().exchangeRate) > 0),
  );
  readonly origenDeAbonoValido = computed(() => !!this.cuentaOrigenSeleccionada());
  private tarjetaDelOrigen: string | undefined;
  private readonly origenPorDefecto = effect(() => {
    const cuentas = this.cuentasDeOrigen();
    const moneda = this.monedaDelAbono();
    const tarjetaId = this.tarjeta()?.id;
    const cambioTarjeta = tarjetaId !== this.tarjetaDelOrigen;
    this.tarjetaDelOrigen = tarjetaId;
    if (cambioTarjeta || !cuentas.some((c) => c.id === untracked(this.cuentaDeOrigen))) {
      this.montoDeOrigen.set(0);
      this.campoTasaDeOrigen.set({ exchangeRate: null });
      const nativas = cuentas.filter((c) => c.currency === moneda);
      this.cuentaDeOrigen.set(
        (
          nativas.find((c) => c.type === 'savings') ??
          nativas[0] ??
          cuentas.find((c) => c.type === 'savings') ??
          cuentas[0]
        )?.id ?? '',
      );
    }
  });
  readonly opcionesDeOrigen = computed(() =>
    this.cuentasDeOrigen().map((c) => ({ value: c.id, label: `${c.name} · ${c.currency}` })),
  );
  cambiarOrigenDeAbono(id: string): void {
    const anterior = this.monedaDeOrigen();
    this.cuentaDeOrigen.set(id);
    if (anterior !== this.monedaDeOrigen()) {
      this.montoDeOrigen.set(0);
      this.campoTasaDeOrigen.set({ exchangeRate: null });
    }
  }
  minimoEnMoneda(moneda: string): number {
    return 10 ** -decimalsFor(moneda);
  }
  private montoNativoValido(monto: number, moneda: string): boolean {
    return (
      Number.isFinite(monto) &&
      monto > 0 &&
      Number.isSafeInteger(Math.round(monto * 10 ** decimalsFor(moneda))) &&
      Number(monto.toFixed(decimalsFor(moneda))) === monto
    );
  }
  readonly montoOrigenValido = computed(
    () => !this.abonoCruzado() || this.montoNativoValido(this.montoDeOrigen(), this.monedaDeOrigen()),
  );
  readonly montoDestinoValido = computed(() => this.montoNativoValido(this.cardPaymentAmount(), this.monedaDelAbono()));
  readonly tasaOrigenAplicada = computed(() =>
    this.monedaDeOrigen() === this.monedaBaseDelAbono()
      ? 1
      : this.abonoCruzado()
        ? this.campoTasaDeOrigen().exchangeRate
        : this.campoTasaDeAbono().exchangeRate,
  );
  readonly tasaDestinoAplicada = computed(() =>
    this.monedaDelAbono() === this.monedaBaseDelAbono() ? 1 : this.campoTasaDeAbono().exchangeRate,
  );
  readonly importeDeOrigen = computed(() => (this.abonoCruzado() ? this.montoDeOrigen() : this.cardPaymentAmount()));
  readonly origenEnBase = computed(() =>
    importeEnBaseMenor(
      this.importeDeOrigen(),
      this.monedaDeOrigen(),
      this.monedaBaseDelAbono(),
      this.tasaOrigenAplicada(),
      this.abonoCruzado() ? this.campoTasaDeOrigen().exchangeRateExact : this.campoTasaDeAbono().exchangeRateExact,
    ),
  );
  readonly destinoEnBase = computed(() =>
    importeEnBaseMenor(
      this.cardPaymentAmount(),
      this.monedaDelAbono(),
      this.monedaBaseDelAbono(),
      this.tasaDestinoAplicada(),
      this.campoTasaDeAbono().exchangeRateExact,
    ),
  );
  readonly conversionCoincide = computed(
    () =>
      !this.abonoCruzado() ||
      (this.origenEnBase() !== null &&
        this.destinoEnBase() !== null &&
        this.origenEnBase()! > 0n &&
        this.origenEnBase() === this.destinoEnBase()),
  );
  private mostrarEquivalente(minor: bigint | null): string | null {
    return minor === null
      ? null
      : this.store.money(Number(minor) / 10 ** decimalsFor(this.monedaBaseDelAbono()), this.monedaBaseDelAbono());
  }
  readonly equivalenteDeOrigen = computed(() => this.mostrarEquivalente(this.origenEnBase()));
  readonly equivalenteDeAbono = computed(() => this.mostrarEquivalente(this.destinoEnBase()));
  readonly movimientosDeTarjeta = signal<readonly Movement[]>([]);
  private readonly movimientosPorMoneda = signal<ReadonlyMap<string, readonly Movement[]>>(new Map());
  private readonly cambiosDeCompras = signal<ReadonlyMap<string, CambioDeCompra>>(new Map());
  private readonly fechasSinConversion = signal<readonly string[]>([]);
  readonly historialDeTarjetaIncompleto = signal(false);
  readonly hayConversionesPendientes = computed(() => {
    const corte = this.periodoActual()?.statementDate;
    return this.fechasSinConversion().some((fecha) => !corte || fecha <= corte);
  });
  readonly estadoDeTarjeta = signal<ApiCardStatus | null>(null);
  private readonly traerTarjeta = effect(() => {
    const tarjeta = this.tarjeta();
    this.escrituras.version();
    if (!tarjeta || tarjeta.type !== 'credit') return;
    untracked(() => {
      void this.cargar(tarjeta.id);
    });
  });

  readonly prioridadDeTarjeta = computed(() => {
    const tarjeta = this.tarjeta();
    return tarjeta && isForeignCurrency(tarjeta.currency)
      ? completarPrioridad(tarjeta.foreignPaymentPriority, PRIORIDAD_EN_DOLARES)
      : completarPrioridad(tarjeta?.paymentPriority, PRIORIDAD_EN_PESOS);
  });
  readonly porAntiguedad = computed(() => this.tarjeta()?.applyPaymentPriority === false);
  private readonly ordenDeAbono = computed(() => ordenDeAbono(this.prioridadDeTarjeta(), !this.porAntiguedad()));
  readonly comprasPendientes = computed(() =>
    comprasPendientes(
      this.movimientosDeTarjeta().filter((m) => m.date <= this.store.hoy()),
      this.ordenDeAbono(),
    ),
  );
  readonly saldosPorConcepto = computed(() => saldosPorConcepto(this.comprasPendientes(), this.ordenDeAbono()));
  readonly saldoAFavorVigente = computed(() => {
    const saldo = this.estadoDeTarjeta()?.creditBalance;
    return saldo ? Math.abs(parseMoney(saldo)) : 0;
  });
  readonly cardDebt = computed(() => {
    const estado = this.estadoDeTarjeta();
    if (estado) return parseMoney(estado.debt);
    const account = this.tarjeta();
    return account ? this.store.deudaDe(account) || sumarCentavos(this.comprasPendientes(), (c) => c.pendiente) : 0;
  });
  readonly deudaDesglosada = computed(() => sumarCentavos(this.saldosPorConcepto(), (fila) => fila.saldo));
  readonly descuadreDeAbono = computed(() => {
    const estado = this.estadoDeTarjeta();
    return estado !== null && Math.abs(this.deudaDesglosada() - parseMoney(estado.debt)) > 0.01;
  });
  readonly periodoActual = computed(() => this.estadoDeTarjeta()?.currentPeriod ?? null);
  readonly paymentAllocation = computed(() =>
    aplicarAbono(this.saldosPorConcepto(), this.appliedPayment(), this.porAntiguedad()),
  );
  readonly appliedPayment = computed(() => Math.max(0, Math.min(this.cardPaymentAmount(), this.cardDebt())));
  readonly sinDistribuir = computed(() =>
    Math.max(
      0,
      Math.round((this.appliedPayment() - sumarCentavos(this.paymentAllocation(), (row) => row.aplicado)) * 100) / 100,
    ),
  );
  readonly motivoDeAbono = signal('');
  readonly saldoAFavor = computed(() =>
    Math.max(0, Math.round((this.cardPaymentAmount() - this.appliedPayment()) * 100) / 100),
  );
  readonly paymentAllocationRows = computed(() =>
    this.paymentAllocation().map((row, indice) => ({
      id: String(row.concepto),
      order: String(indice + 1),
      description: this.etiquetaDeConcepto(row.concepto),
      installment: String(this.saldosPorConcepto()[indice]?.compras.length ?? 0),
      before: this.moneyAbono(row.antes),
      applied: this.moneyAbono(row.aplicado),
      after: this.moneyAbono(row.despues),
    })),
  );
  readonly paymentAllocationColumns = computed(() => [
    { key: 'order', label: '#' },
    { key: 'description', label: this.i18n.t('workspace.cardPayment.table.bucket') },
    { key: 'installment', label: this.i18n.t('workspace.cardPayment.table.purchases') },
    { key: 'before', label: this.i18n.t('workspace.cardPayment.table.balanceBefore') },
    { key: 'applied', label: this.i18n.t('workspace.cardPayment.table.applied') },
    { key: 'after', label: this.i18n.t('workspace.cardPayment.table.balanceAfter') },
  ]);
  readonly cardStatementPurchases = computed(() => {
    const periodo = this.periodoActual();
    const compras = this.movimientosDeTarjeta().filter((m) => !m.anulado && m.kind === 'expense' && m.amount < 0);
    const delPeriodo = periodo
      ? compras.filter((m) => m.date >= periodo.range.start && m.date <= periodo.range.end)
      : compras.filter((m) => m.date.slice(0, 7) === this.store.hoy().slice(0, 7));
    return sumBy(delPeriodo, (m) => Math.abs(m.amount));
  });
  private filaDeExtracto(compra: CompraPendiente, interesRegistrado: boolean) {
    const importe = Math.min(compra.pendiente, compra.cuotaDelMes);
    const sinInteres =
      interesRegistrado ||
      compra.concepto === CARD_BUCKET.fees ||
      (compra.tasaAnual === undefined &&
        (compra.concepto === CARD_BUCKET.zeroRatePurchases ||
          compra.concepto === CARD_BUCKET.singleInstallmentPurchases));
    const anual = sinInteres ? 0 : (compra.tasaAnual ?? this.tarjeta()?.annualRate);
    const tasaMensual =
      anual !== undefined && Number.isFinite(anual) && anual >= 0 ? fraccionMensualDesdeEA(anual) : null;
    const interes = tasaMensual === null ? null : Math.round(compra.pendiente * tasaMensual * 100) / 100;
    return {
      ...compra,
      importe,
      tasaMensual,
      interes,
      total: interes === null ? null : importe + interes,
      cambio: this.cambiosDeCompras().get(compra.id),
    };
  }

  private corteDe(movimientos: readonly Movement[], orden: ReturnType<typeof ordenDeAbono>, cuotaDeManejo: number) {
    const periodo = this.periodoActual();
    const alCorte = periodo ? movimientos.filter((m) => m.date <= periodo.statementDate) : movimientos;
    const facturado = (tipo: number) =>
      alCorte.some((m) => !m.anulado && m.tipoApi === tipo && (!periodo || m.date >= periodo.range.start));
    const interesRegistrado = !!periodo && facturado(MovementKind.cardInterest);
    const posteriores = periodo ? movimientos.filter((m) => !m.anulado && m.date > periodo.statementDate) : [];
    const cargosNuevos = new Set(posteriores.filter((m) => m.amount < 0).map((m) => m.id));
    return {
      filas: comprasPendientes(alCorte, orden).map((compra) => this.filaDeExtracto(compra, interesRegistrado)),
      manejo: periodo && facturado(MovementKind.cardFee) ? 0 : cuotaDeManejo,
      abonado: sumarCentavos(
        posteriores.filter(
          (m) => m.amount > 0 && m.date <= this.store.hoy() && !(m.cargoPagado && cargosNuevos.has(m.cargoPagado)),
        ),
        (m) => m.amount,
      ),
    };
  }

  private readonly corteDeLaTarjeta = computed(() =>
    this.corteDe(this.movimientosDeTarjeta(), this.ordenDeAbono(), this.tarjeta()?.monthlyFee ?? 0),
  );
  readonly detalleDeCuotasAlCorte = computed(() => this.corteDeLaTarjeta().filas);
  readonly abonadoTrasElCorte = computed(() => this.corteDeLaTarjeta().abonado);

  readonly cortesPorMoneda = computed(() => {
    const movimientos = this.movimientosPorMoneda();
    const periodo = this.periodoActual();
    const tarjeta = this.tarjeta();
    const construir = (moneda: 'COP' | 'USD') => {
      const prioridad =
        moneda === 'USD'
          ? completarPrioridad(tarjeta?.foreignPaymentPriority, PRIORIDAD_EN_DOLARES)
          : completarPrioridad(tarjeta?.paymentPriority, PRIORIDAD_EN_PESOS);
      const { filas, manejo, abonado } = this.corteDe(
        movimientos.get(moneda) ?? [],
        ordenDeAbono(prioridad, !this.porAntiguedad()),
        tarjeta?.currency === moneda ? (tarjeta.monthlyFee ?? 0) : 0,
      );
      const base = sumarCentavos(filas, (fila) => fila.importe);
      const interes = filas.some((fila) => fila.interes === null)
        ? null
        : sumarCentavos(filas, (fila) => fila.interes ?? 0);
      return {
        filas,
        base,
        interes,
        manejo,
        abonado,
        minimo:
          !periodo || interes === null
            ? null
            : Math.max(0, Math.round((base + interes + manejo - abonado) * 100) / 100),
      };
    };
    return { COP: construir('COP'), USD: construir('USD') };
  });
  readonly nextInstallments = computed(() => sumarCentavos(this.detalleDeCuotasAlCorte(), (fila) => fila.importe));
  readonly interesesAlCorte = computed(() => {
    const filas = this.detalleDeCuotasAlCorte();
    return filas.some((fila) => fila.interes === null) ? null : sumarCentavos(filas, (fila) => fila.interes ?? 0);
  });
  readonly cardEstimatedInterest = computed(() => {
    const interes = this.interesesAlCorte();
    return this.detalleDeCuotasAlCorte().length && interes !== null ? Math.round(interes) : null;
  });
  readonly minimoEstimadoDelCorte = computed(() => {
    const intereses = this.interesesAlCorte();
    if (
      intereses === null ||
      this.hayConversionesPendientes() ||
      this.historialDeTarjetaIncompleto() ||
      !this.estadoDeTarjeta() ||
      (!this.detalleDeCuotasAlCorte().length && this.cardDebt() > 0)
    )
      return null;
    return Math.max(
      0,
      Math.round((this.nextInstallments() + intereses + this.cuotaDeManejo() - this.abonadoTrasElCorte()) * 100) / 100,
    );
  });
  // El resumen del corte vigente, para una sola moneda, reutiliza el mismo cálculo del servidor que Inicio.
  // El detalle local conserva su naturaleza de estimación; no suma monedas ni afirma completitud si faltan datos.
  readonly minimoVisibleDelCorte = computed(() => {
    const estimado = this.minimoEstimadoDelCorte();
    const tarjeta = this.tarjeta();
    const reportado = this.estadoDeTarjeta()?.minimumPayment;
    if (estimado === null || !tarjeta || reportado?.currency !== tarjeta.currency) return estimado;
    const monto = Number(reportado.amount);
    return Number.isFinite(monto) && monto >= 0 ? monto : estimado;
  });
  readonly minimoDifiereDelDetalle = computed(() => this.minimoVisibleDelCorte() !== this.minimoEstimadoDelCorte());

  readonly cuotaDeManejo = computed(() => this.corteDeLaTarjeta().manejo);
  readonly cardStatementTotal = computed(() =>
    Math.max(
      0,
      Math.round(
        this.nextInstallments() +
          (this.cardEstimatedInterest() ?? 0) +
          this.cuotaDeManejo() -
          this.abonadoTrasElCorte(),
      ),
    ),
  );

  etiquetaDeConcepto(concepto: number): string {
    return this.i18n.t(`card.bucket.${claveDeConcepto(concepto) ?? 'fees'}`);
  }

  readonly abonoConfirmable = computed(
    () =>
      this.origenDeAbonoValido() &&
      this.tasaDeAbonoValida() &&
      this.tasaDeOrigenValida() &&
      this.montoDestinoValido() &&
      this.montoOrigenValido() &&
      this.conversionCoincide() &&
      this.destinoEnBase() !== null &&
      this.destinoEnBase()! > 0n &&
      this.origenEnBase() !== null &&
      this.origenEnBase()! > 0n &&
      !this.descuadreDeAbono() &&
      this.sinDistribuir() === 0,
  );

  async confirmarAbono(): Promise<void> {
    const card = this.tarjeta();
    if (!card || !this.abonoConfirmable()) return;
    const guardado = await this.acciones
      .run(
        'card:payment',
        () =>
          this.movementCommands.asentar(
            {
              tipo: 'pagoDeTarjeta',
              fecha: this.store.hoy(),
              origenId: this.cuentaDeOrigen(),
              tarjetaId: card.id,
              descripcion: this.motivoDeAbono().trim() || `Abono a ${card.name}`,
              monto: this.importeDeOrigen(),
              ...(this.monedaDeOrigen() !== this.monedaBaseDelAbono()
                ? {
                    tasa: this.tasaOrigenAplicada()!,
                    tasaExacta: this.abonoCruzado()
                      ? this.campoTasaDeOrigen().exchangeRateExact
                      : this.campoTasaDeAbono().exchangeRateExact,
                  }
                : {}),
              ...(this.abonoCruzado()
                ? {
                    monedaDestino: this.monedaDelAbono(),
                    montoDestino: this.cardPaymentAmount(),
                    ...(this.requiereTasaDeAbono()
                      ? {
                          tasaDestino: this.campoTasaDeAbono().exchangeRate!,
                          tasaDestinoExacta: this.campoTasaDeAbono().exchangeRateExact,
                        }
                      : {}),
                  }
                : {}),
              desglose: this.paymentAllocation()
                .filter((fila) => fila.aplicado > 0)
                .map((fila) => ({ concepto: fila.concepto, monto: fila.aplicado })),
            },
            this.store.abonoDesdePlan()?.tarjetaId === card.id ? (this.store.abonoDesdePlan() ?? undefined) : undefined,
          ),
        {
          loading: this.i18n.t('form.movement.toast.loading'),
          success: this.i18n.t('form.movement.toast.success'),
          error: (error) => (error instanceof Error ? error.message : this.i18n.t('form.movement.error.saveFailed')),
        },
      )
      .then(
        () => true,
        () => false,
      );
    if (!guardado) return;
    this.motivoDeAbono.set('');
    this.store.inspect('card', card.id);
    this.store.cardPaymentMode.set(false);
  }

  private versionCarga = 0;
  private async cargar(id: string): Promise<void> {
    const version = ++this.versionCarga;
    this.estadoDeTarjeta.set(null);
    this.movimientosDeTarjeta.set([]);
    this.cambiosDeCompras.set(new Map());
    this.movimientosPorMoneda.set(new Map());
    this.fechasSinConversion.set([]);
    this.historialDeTarjetaIncompleto.set(false);
    const catalogo = this.store.kindCatalog();
    const movimientos: Movement[] = [];
    const enSuMoneda = new Map<string, Movement[]>();
    const agregarEnMoneda = (divisa: string, fila: Movement) => {
      const lista = enSuMoneda.get(divisa) ?? [];
      lista.push(fila);
      enSuMoneda.set(divisa, lista);
    };
    const cambios = new Map<string, CambioDeCompra>();
    const sinConversion: string[] = [];
    const moneda = this.tarjeta()?.currency;
    let historialIncompleto = false;
    try {
      const respuesta = await traerMovimientosFiltrados(this.api, { cards: [id] });
      historialIncompleto = !respuesta.completos;
      // El reparto de una compra crea cuentas por cobrar sin flujo en la tarjeta.
      for (const m of respuesta.movs) {
        if (m.flow === CashFlow.none) continue;
        const movimiento = toMovement(this.i18n, catalogo, m);
        const { original, base, rate, rateAsOf } = m.amount;
        const originalFirmado = Math.sign(movimiento.amount) * parseMoney(original);
        const detalleNativo = m.allocation
          ?.filter((parte) => parte.amount.currency === original.currency)
          .map((parte) => ({ concepto: parte.bucket, monto: parseMoney(parte.amount) }));
        const nativo: Movement = {
          ...movimiento,
          amount: originalFirmado,
          ...(m.installments && m.paidInstallments == null ? { installmentCurrent: 1 } : {}),
          desglose: detalleNativo?.length ? detalleNativo : undefined,
        };
        if (!movimiento.anulado && movimiento.amount > 0 && m.allocation?.length) {
          const otrasMonedas = new Set(m.allocation.map((parte) => parte.amount.currency));
          otrasMonedas.add(original.currency);
          for (const divisa of otrasMonedas) {
            const partes = m.allocation
              .filter((parte) => parte.amount.currency === divisa)
              .map((parte) => ({ concepto: parte.bucket, monto: parseMoney(parte.amount) }));
            const aplicado = sumarCentavos(partes, (parte) => parte.monto);
            if (aplicado > 0) {
              agregarEnMoneda(divisa, { ...nativo, amount: aplicado, desglose: partes });
            }
          }
        } else {
          agregarEnMoneda(original.currency, nativo);
        }
        if (original.currency !== base.currency && Number(rate) > 0) {
          cambios.set(m.id, { moneda: original.currency, importe: original.amount, tasa: rate, fecha: rateAsOf });
        }
        if (!movimiento.anulado && moneda) {
          const exacto = original.currency === moneda ? original : base.currency === moneda ? base : null;
          if (!exacto || (original.currency !== moneda && !(Number(rate) > 0))) {
            sinConversion.push(m.date);
            continue;
          }
          movimiento.amount = Math.sign(movimiento.amount) * parseMoney(exacto);
          if (original.currency !== moneda) {
            cambios.set(m.id, { moneda: original.currency, importe: original.amount, tasa: rate, fecha: rateAsOf });
          }
          if (m.allocation?.length) {
            const proporcion = parseMoney(original) > 0 ? parseMoney(exacto) / parseMoney(original) : 0;
            movimiento.desglose = m.allocation.map((parte) => ({
              concepto: parte.bucket,
              monto:
                parte.amount.currency === moneda
                  ? parseMoney(parte.amount)
                  : parte.amount.currency === original.currency
                    ? parseMoney(parte.amount) * proporcion
                    : 0,
            }));
          }
        }
        movimientos.push(
          m.installments && m.paidInstallments == null ? { ...movimiento, installmentCurrent: 1 } : movimiento,
        );
      }
    } catch {
      historialIncompleto = true;
      movimientos.length = 0;
      enSuMoneda.clear();
    }
    if (version !== this.versionCarga || this.tarjeta()?.id !== id) return;
    this.historialDeTarjetaIncompleto.set(historialIncompleto);
    this.movimientosDeTarjeta.set(movimientos);
    this.movimientosPorMoneda.set(enSuMoneda);
    this.cambiosDeCompras.set(cambios);
    this.fechasSinConversion.set(sinConversion);
    try {
      const estado = (await firstValueFrom(this.api.cardStatus(id))) as ApiCardStatus;
      if (version === this.versionCarga && this.tarjeta()?.id === id) this.estadoDeTarjeta.set(estado);
    } catch {
      if (version === this.versionCarga) this.estadoDeTarjeta.set(null);
    }
  }
}
