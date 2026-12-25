import { clasificar, type Movement } from '@core/state';
import { type CardBucket, PRIORIDAD_EN_PESOS, conceptoDeCompra } from '@core/api';

export interface CompraPendiente {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly concepto: CardBucket;
  readonly cuotaActual: number;
  readonly cuotas: number;
  readonly cuotaDelMes: number;
  readonly pendiente: number;
  readonly tasaAnual?: number;
}

export interface SaldoPorConcepto {
  readonly concepto: CardBucket;
  readonly compras: readonly CompraPendiente[];
  readonly saldo: number;
}

export interface AplicacionDeAbono {
  readonly concepto: CardBucket;
  readonly antes: number;
  readonly aplicado: number;
  readonly despues: number;
}

const redondear = (valor: number) => Math.round(valor * 100) / 100;

function sumBy<T>(items: Iterable<T>, valor: (item: T) => number): number {
  let total = 0;
  for (const item of items) total = redondear(total + valor(item));
  return total;
}

interface CargoConHistorial {
  readonly compra: { -readonly [K in keyof CompraPendiente]: CompraPendiente[K] };
  readonly cargo: Movement;
  historico: number;
}

function aplicarAlCargoPagado(pago: Movement, cargos: readonly CargoConHistorial[]): number {
  const importe = Math.abs(pago.amount);
  const fila = pago.cargoPagado ? cargos.find(({ cargo }) => cargo.id === pago.cargoPagado) : undefined;
  if (!fila) return importe;
  const cubierto = Math.min(importe, fila.historico);
  fila.historico = redondear(fila.historico - cubierto);
  const aplicado = Math.min(redondear(importe - cubierto), fila.compra.pendiente);
  fila.compra.pendiente = redondear(fila.compra.pendiente - aplicado);
  return redondear(importe - cubierto - aplicado);
}

export function comprasPendientes(
  movimientos: readonly Movement[],
  prioridad: readonly CardBucket[] = PRIORIDAD_EN_PESOS,
  modo: 'extracto' | 'confirmado' = 'extracto',
): CompraPendiente[] {
  const cargos = movimientos
    .filter(
      (m) =>
        !m.anulado &&
        (modo !== 'confirmado' || m.status === 'confirmed') &&
        m.kind === 'expense' &&
        clasificar(m).flujo === 'sale',
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const pagos = movimientos
    .filter(
      (m) =>
        !m.anulado &&
        (modo !== 'confirmado' || m.status === 'confirmed') &&
        m.kind !== 'expense' &&
        clasificar(m).flujo === 'entra',
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const brutas = cargos.map((m) => {
    const cuotas = Math.max(1, m.installmentTotal ?? 1);
    const cuotaActual =
      m.paidInstallments != null
        ? m.paidInstallments + 1
        : modo === 'confirmado'
          ? 1
          : Math.min(cuotas, Math.max(1, m.installmentCurrent ?? 1));
    const monto = Math.abs(m.amount);
    const concepto = conceptoDeCompra({
      kind: m.kind,
      cardBucket: m.cardBucket,
      installmentTotal: cuotas,
      originalCurrency: m.originalCurrency,
      movementSubtype: m.movementSubtype,
    }) as CardBucket;
    return {
      id: m.id,
      fecha: m.date,
      descripcion: m.description,
      concepto,
      cuotaActual,
      cuotas,
      cuotaDelMes: redondear(monto / cuotas),
      pendiente: redondear((monto * (cuotas - cuotaActual + 1)) / cuotas),
      ...(m.purchaseApr !== undefined && m.purchaseApr !== null ? { tasaAnual: m.purchaseApr } : {}),
    };
  });
  const posicion = (concepto: CardBucket) => {
    const indice = prioridad.indexOf(concepto);
    return indice < 0 ? prioridad.length : indice;
  };
  // El contador de cuotas importado ya reduce el capital. Los pagos explícitos
  // posteriores al corte se aplican sobre ese saldo, sin exigir el historial previo.
  const ordenadas: CargoConHistorial[] = brutas
    .map((compra, i) => ({
      compra,
      cargo: cargos[i],
      historico: redondear(Math.abs(cargos[i].amount) - compra.pendiente),
    }))
    .sort((a, b) => posicion(a.compra.concepto) - posicion(b.compra.concepto));
  for (const pago of pagos) {
    let disponible = aplicarAlCargoPagado(pago, ordenadas);
    if (disponible <= 0) continue;
    let sinAplicar = 0;
    const partes = pago.desglose?.length ? pago.desglose : [{ concepto: null, monto: disponible }];
    for (const parte of partes) {
      let restante = Math.min(disponible, Math.max(0, parte.monto));
      disponible = redondear(disponible - restante);
      const elegibles = ordenadas.filter(
        ({ compra, cargo }) =>
          compra.fecha <= pago.date &&
          cargo.accountId === pago.accountId &&
          (parte.concepto === null || parte.concepto === compra.concepto),
      );
      // Los registros antiguos sin desglose pueden incluir las cuotas ya contadas.
      if (parte.concepto === null) {
        for (const fila of elegibles) {
          if (fila.cargo.paidInstallments != null && pago.kind === 'payment') continue;
          const cubierto = Math.min(restante, fila.historico);
          fila.historico = redondear(fila.historico - cubierto);
          restante = redondear(restante - cubierto);
        }
      }
      for (const { compra } of elegibles) {
        if (restante <= 0) break;
        const aplicado = Math.min(compra.pendiente, restante);
        compra.pendiente = redondear(compra.pendiente - aplicado);
        restante = redondear(restante - aplicado);
      }
      sinAplicar = redondear(sinAplicar + restante);
    }
    // El excedente verdadero queda a favor y amortiza cargos posteriores por fecha.
    // No inventamos una asignación para un pago cuyo concepto no coincide con deudas vigentes.
    const deudaAnterior = ordenadas.some(
      ({ compra, cargo }) =>
        cargo.accountId === pago.accountId && compra.fecha <= pago.date && compra.pendiente > 0.005,
    );
    if (!deudaAnterior) {
      let credito = redondear(disponible + sinAplicar);
      for (const { compra } of ordenadas
        .filter(({ compra, cargo }) => cargo.accountId === pago.accountId && compra.fecha > pago.date)
        .sort((a, b) => a.compra.fecha.localeCompare(b.compra.fecha) || a.compra.id.localeCompare(b.compra.id))) {
        if (credito <= 0) break;
        const aplicado = Math.min(compra.pendiente, credito);
        compra.pendiente = redondear(compra.pendiente - aplicado);
        credito = redondear(credito - aplicado);
      }
    }
  }
  const pendientes = brutas.filter((compra) => compra.pendiente > 0.005);
  if (modo === 'confirmado') {
    for (const { compra, cargo } of ordenadas) {
      if (compra.pendiente <= 0.005) continue;
      const monto = Math.abs(cargo.amount);
      // Una cuota parcial permanece pendiente. La tolerancia evita una cuota extra por redondeo.
      const restantes = Math.max(1, Math.ceil(((compra.pendiente - 0.005) * compra.cuotas) / monto));
      compra.cuotaActual = Math.max(compra.cuotaActual, compra.cuotas - restantes + 1);
    }
  }
  return pendientes;
}

export function saldosPorConcepto(
  compras: readonly CompraPendiente[],
  prioridad: readonly CardBucket[],
): SaldoPorConcepto[] {
  const orden = (concepto: CardBucket) => {
    const posicion = prioridad.indexOf(concepto);
    return posicion < 0 ? prioridad.length : posicion;
  };
  const conceptos = [...new Set(compras.map((c) => c.concepto))].sort((a, b) => orden(a) - orden(b));
  return conceptos.map((concepto) => {
    const delConcepto = compras.filter((c) => c.concepto === concepto);
    return { concepto, compras: delConcepto, saldo: redondear(sumBy(delConcepto, (c) => c.pendiente)) };
  });
}

export function ordenDeAbono(prioridad: readonly CardBucket[], aplicarPrioridad: boolean): readonly CardBucket[] {
  return aplicarPrioridad ? prioridad : [];
}

function aplicadoPorAntiguedad(saldos: readonly SaldoPorConcepto[], monto: number): Map<CardBucket, number> {
  const compras = saldos
    .flatMap((saldo) => saldo.compras)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  const aplicado = new Map<CardBucket, number>();
  let restante = Math.max(0, monto);
  for (const compra of compras) {
    const parte = redondear(Math.min(compra.pendiente, restante));
    restante = redondear(restante - parte);
    aplicado.set(compra.concepto, redondear((aplicado.get(compra.concepto) ?? 0) + parte));
  }
  return aplicado;
}

export function aplicarAbono(
  saldos: readonly SaldoPorConcepto[],
  monto: number,
  porAntiguedad = false,
): AplicacionDeAbono[] {
  const deLaMasVieja = porAntiguedad ? aplicadoPorAntiguedad(saldos, monto) : null;
  let restante = Math.max(0, monto);
  return saldos.map((saldo) => {
    const aplicado = deLaMasVieja
      ? (deLaMasVieja.get(saldo.concepto) ?? 0)
      : redondear(Math.min(saldo.saldo, restante));
    restante = redondear(restante - aplicado);
    return { concepto: saldo.concepto, antes: saldo.saldo, aplicado, despues: redondear(saldo.saldo - aplicado) };
  });
}
