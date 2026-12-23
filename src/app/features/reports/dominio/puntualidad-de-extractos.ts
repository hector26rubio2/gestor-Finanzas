import type { ApiCardStatementTrace } from '@core/api/card-statement-trace.api';
import type { ApiMoney } from '@core/api/shared-api-types';
import { decimalsFor } from '@core/utils/money';
import type { EventoDePuntualidad } from './matriz-puntualidad';

export interface EntradaDePuntualidadDeExtractos {
  readonly extractos: readonly ApiCardStatementTrace[];
  readonly start: string;
  readonly end: string;
  readonly asOf: string;
  readonly etiqueta: (tarjetaId: string, moneda: string) => string;
}

const MS_DEL_DIA = 86_400_000;
const MAX_PRECISION_NUMERICA = BigInt(Number.MAX_SAFE_INTEGER);

function dia(fecha: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const instante = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(+instante) && instante.toISOString().slice(0, 10) === fecha ? +instante / MS_DEL_DIA : null;
}

function aMenores(dinero: ApiMoney | undefined, moneda: string, escala: number): bigint | null {
  if (dinero?.currency !== moneda || typeof dinero.amount !== 'string') return null;
  const partes = /^\+?(\d{1,17})(?:\.(\d{1,17}))?$/.exec(dinero.amount);
  if (!partes) return null;
  const [, entero, fraccion = ''] = partes;
  if (/[1-9]/.test(fraccion.slice(escala))) return null;
  return BigInt(entero + fraccion.slice(0, escala).padEnd(escala, '0'));
}

function totalEnMoneda(menores: bigint, escala: number): number | null {
  return menores <= MAX_PRECISION_NUMERICA ? Number(menores) / 10 ** escala : null;
}

interface PagoConfirmado {
  readonly efectiva: string;
  readonly diaEfectivo: number;
  readonly monto: bigint;
}

function pagosVigentesAlCorte(
  extracto: ApiCardStatementTrace,
  moneda: string,
  escala: number,
  corte: string,
): { vigentes: PagoConfirmado[]; hayEvidenciaAlCorte: boolean } | null {
  if (!Array.isArray(extracto.payments)) return null;
  const vigentes: PagoConfirmado[] = [];
  const ids = new Set<string>();
  const movimientos = new Set<string>();
  let hayEvidenciaAlCorte = false;
  for (const pago of extracto.payments) {
    if (!pago.id || !pago.paymentMovementId || ids.has(pago.id) || movimientos.has(pago.paymentMovementId)) return null;
    ids.add(pago.id);
    movimientos.add(pago.paymentMovementId);
    const diaEfectivo = dia(pago.effectiveDate);
    if (diaEfectivo === null || pago.effectiveDate < extracto.statementDate) return null;
    if (pago.effectiveDate > corte) continue;
    hayEvidenciaAlCorte = true;
    const monto = aMenores(pago.amountApplied, moneda, escala);
    if (monto === null || monto <= 0n) return null;

    const reverso = pago.reversalMovementId;
    const fechaReverso = pago.reversedOn;
    // Un reverso conocido sin fecha no permite reconstruir qué estaba vigente al corte.
    if (
      !!reverso !== !!fechaReverso ||
      (fechaReverso && (dia(fechaReverso) === null || fechaReverso < pago.effectiveDate))
    ) {
      return null;
    }
    if (fechaReverso && fechaReverso <= corte) continue;
    vigentes.push({ efectiva: pago.effectiveDate, diaEfectivo, monto });
  }
  return { vigentes: vigentes.sort((a, b) => a.efectiva.localeCompare(b.efectiva)), hayEvidenciaAlCorte };
}

/**
 * Usa aplicaciones de pago explícitas del extracto. No usa vistas de saldo actuales, hora de
 * vinculación ni otros movimientos: no prueban que se cubriera ese mínimo en el corte histórico.
 */
export function puntualidadDeExtractos(entrada: EntradaDePuntualidadDeExtractos): readonly EventoDePuntualidad[] {
  const { start, end, asOf, extractos, etiqueta } = entrada;
  if ([start, end, asOf].some((f) => dia(f) === null) || start > end) return [];
  const corte = asOf < end ? asOf : end;
  const filas: EventoDePuntualidad[] = [];
  const ids = new Set<string>();

  for (const extracto of extractos) {
    const vence = dia(extracto.dueDate);
    if (
      !extracto.id ||
      !extracto.cardId ||
      extracto.cancelledAt ||
      ids.has(extracto.id) ||
      vence === null ||
      extracto.dueDate < start ||
      extracto.dueDate > end
    )
      continue;
    ids.add(extracto.id);
    const moneda = extracto.minimumPayment?.currency ?? extracto.billedAmount?.currency;
    if (!moneda || !/^[A-Z]{3}$/.test(moneda)) continue;
    const escala = decimalsFor(moneda);
    if (!Number.isInteger(escala) || escala < 0 || escala > 17) continue;
    const minimo = aMenores(extracto.minimumPayment, moneda, escala);
    const facturado = aMenores(extracto.billedAmount, moneda, escala);
    if (minimo === 0n) continue;

    const base: EventoDePuntualidad = {
      id: 'extracto:' + extracto.id,
      grupoId: JSON.stringify([extracto.cardId, moneda]),
      grupo: etiqueta(extracto.cardId, moneda) + ' · ' + moneda,
      esperado: extracto.dueDate,
      efectivo: null,
      registrado: null,
      dias: null,
      estado: extracto.dueDate > corte ? 'futuro' : 'sinEvidencia',
      pendiente: null,
      moneda,
    };
    if (
      minimo === null ||
      facturado === null ||
      minimo > facturado ||
      dia(extracto.periodStart) === null ||
      dia(extracto.statementDate) === null ||
      extracto.periodStart > extracto.statementDate ||
      extracto.statementDate > extracto.dueDate
    ) {
      filas.push(base);
      continue;
    }
    const pagos = pagosVigentesAlCorte(extracto, moneda, escala, corte);
    if (!pagos?.hayEvidenciaAlCorte) {
      filas.push(base);
      continue;
    }
    let cubierto = 0n;
    let fechaCubierta: PagoConfirmado | null = null;
    for (const pago of pagos.vigentes) {
      cubierto += pago.monto;
      if (cubierto >= minimo) {
        fechaCubierta = pago;
        break;
      }
    }
    if (fechaCubierta) {
      filas.push({
        ...base,
        efectivo: fechaCubierta.efectiva,
        dias: fechaCubierta.diaEfectivo - vence,
        estado: 'medido',
        pendiente: 0,
      });
    } else {
      filas.push({
        ...base,
        estado: extracto.dueDate > corte ? 'futuro' : 'pendiente',
        pendiente: totalEnMoneda(minimo - cubierto, escala),
      });
    }
  }

  return filas.sort((a, b) => (a.esperado ?? '').localeCompare(b.esperado ?? '') || a.id.localeCompare(b.id));
}
