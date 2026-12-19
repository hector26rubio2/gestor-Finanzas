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
import { isForeignCurrency, parseMoney, sumBy } from '@core/utils';
import { AsyncActionService } from '@core/utils/async-action.service';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import { CashFlow } from '@core/utils/movement-kinds';
import type { Account, Movement } from '@core/state';
import { AppStore, MovementCommands } from '@core/state';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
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

  readonly cardPaymentAmount = signal(500000);
  private readonly prepararAbonoDePlan = effect(() => {
    const plan = this.store.abonoDesdePlan();
    if (!plan) return;
    if (!this.store.cardPaymentMode()) {
      this.store.abonoDesdePlan.set(null);
      return;
    }
    if (this.tarjeta()?.id === plan.tarjetaId) this.cardPaymentAmount.set(plan.montoSugerido);
  });
  readonly cuentaDeOrigen = signal('');
  readonly cuentasDeOrigen = computed(() => this.store.data().accounts.filter((a) => a.type !== 'credit'));
  private readonly origenPorDefecto = effect(() => {
    const cuentas = this.cuentasDeOrigen();
    if (!cuentas.some((c) => c.id === untracked(this.cuentaDeOrigen)))
      this.cuentaDeOrigen.set((cuentas.find((c) => c.type === 'savings') ?? cuentas[0])?.id ?? '');
  });
  readonly opcionesDeOrigen = computed(() => this.cuentasDeOrigen().map((c) => ({ value: c.id, label: c.name })));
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
  readonly comprasPendientes = computed(() => comprasPendientes(this.movimientosDeTarjeta(), this.ordenDeAbono()));
  readonly saldosPorConcepto = computed(() => saldosPorConcepto(this.comprasPendientes(), this.ordenDeAbono()));
  readonly cardDebt = computed(() => {
    const estado = this.estadoDeTarjeta();
    if (estado) return parseMoney(estado.debt);
    const account = this.tarjeta();
    return account ? this.store.deudaDe(account) || sumBy(this.comprasPendientes(), (c) => c.pendiente) : 0;
  });
  readonly periodoActual = computed(() => this.estadoDeTarjeta()?.currentPeriod ?? null);
  readonly paymentAllocation = computed(() =>
    aplicarAbono(this.saldosPorConcepto(), this.appliedPayment(), this.porAntiguedad()),
  );
  readonly appliedPayment = computed(() => Math.max(0, Math.min(this.cardPaymentAmount(), this.cardDebt())));
  readonly sinDistribuir = computed(() =>
    Math.max(
      0,
      Math.round((this.appliedPayment() - sumBy(this.paymentAllocation(), (row) => row.aplicado)) * 100) / 100,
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
      before: this.store.money(row.antes),
      applied: this.store.money(row.aplicado),
      after: this.store.money(row.despues),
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
  readonly comprasAlCorte = computed(() => {
    const periodo = this.periodoActual();
    if (!periodo) return this.comprasPendientes();
    const corte = periodo.statementDate < periodo.range.end ? periodo.statementDate : periodo.range.end;
    return comprasPendientes(
      this.movimientosDeTarjeta().filter((m) => m.date <= corte),
      this.ordenDeAbono(),
    );
  });
  private filaDeExtracto(compra: CompraPendiente) {
    const importe = Math.min(compra.pendiente, compra.cuotaDelMes);
    const porDefecto =
      compra.concepto === CARD_BUCKET.zeroRatePurchases || compra.concepto === CARD_BUCKET.singleInstallmentPurchases
        ? 0
        : this.tarjeta()?.annualRate;
    const anual = compra.tasaAnual ?? porDefecto;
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

  readonly detalleDeCuotasAlCorte = computed(() => this.comprasAlCorte().map((compra) => this.filaDeExtracto(compra)));

  readonly cortesPorMoneda = computed(() => {
    const movimientos = this.movimientosPorMoneda();
    const periodo = this.periodoActual();
    const corte = periodo
      ? periodo.statementDate < periodo.range.end
        ? periodo.statementDate
        : periodo.range.end
      : null;
    const tarjeta = this.tarjeta();
    const cuotaManejo = this.cuotaDeManejo();
    const construir = (moneda: 'COP' | 'USD') => {
      const prioridad =
        moneda === 'USD'
          ? completarPrioridad(tarjeta?.foreignPaymentPriority, PRIORIDAD_EN_DOLARES)
          : completarPrioridad(tarjeta?.paymentPriority, PRIORIDAD_EN_PESOS);
      const filas = comprasPendientes(
        (movimientos.get(moneda) ?? []).filter((m) => !corte || m.date <= corte),
        ordenDeAbono(prioridad, !this.porAntiguedad()),
      ).map((compra) => this.filaDeExtracto(compra));
      const base = sumarCentavos(filas, (fila) => fila.importe);
      const interes = filas.some((fila) => fila.interes === null)
        ? null
        : sumarCentavos(filas, (fila) => fila.interes ?? 0);
      const manejo = tarjeta?.currency === moneda ? cuotaManejo : 0;
      return {
        filas,
        base,
        interes,
        manejo,
        minimo: !periodo || interes === null ? null : Math.round((base + interes + manejo) * 100) / 100,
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
    return Math.round((this.nextInstallments() + intereses + this.cuotaDeManejo()) * 100) / 100;
  });
  // El resumen del corte vigente, para una sola moneda, reutiliza el mismo cálculo del servidor que Inicio.
  // El detalle local conserva su naturaleza de estimación; no suma monedas ni afirma completitud si faltan datos.
  readonly minimoVisibleDelCorte = computed(() => {
    const estimado = this.minimoEstimadoDelCorte();
    const tarjeta = this.tarjeta();
    const reportado = this.estadoDeTarjeta()?.minimumPayment;
    if (estimado === null || !tarjeta || tarjeta.dualCurrency || reportado?.currency !== tarjeta.currency)
      return estimado;
    const monto = Number(reportado.amount);
    return Number.isFinite(monto) && monto >= 0 && (monto > 0 || estimado === 0) ? monto : estimado;
  });
  readonly minimoDifiereDelDetalle = computed(() => this.minimoVisibleDelCorte() !== this.minimoEstimadoDelCorte());

  readonly cuotaDeManejo = computed(() => this.tarjeta()?.monthlyFee ?? 0);
  readonly cardStatementTotal = computed(() =>
    Math.round(this.nextInstallments() + (this.cardEstimatedInterest() ?? 0) + this.cuotaDeManejo()),
  );

  etiquetaDeConcepto(concepto: number): string {
    return this.i18n.t(`card.bucket.${claveDeConcepto(concepto) ?? 'fees'}`);
  }

  async confirmarAbono(): Promise<void> {
    const card = this.tarjeta();
    if (
      !card ||
      this.sinDistribuir() > 0 ||
      !Number.isFinite(this.cardPaymentAmount()) ||
      this.cardPaymentAmount() <= 0
    )
      return;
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
              monto: this.cardPaymentAmount(),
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
