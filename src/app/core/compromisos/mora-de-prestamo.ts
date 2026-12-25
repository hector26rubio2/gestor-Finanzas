import type { ApiObligation } from '@core/api/obligations.api';
import { addMonthsToIso } from '@core/utils/dates';
import { parseMoney } from '@core/utils/money';
import { cuotaFija, enFraccion } from '@core/utils/tasas';
import {
  abonosDeObligacion,
  capitalDeObligacion,
  cuotaDeObligacion,
  obligacionSaldada,
  tasaMensualDeObligacion,
} from './cuota-de-obligacion';

export interface CuotaEnMora {
  readonly numero: number;
  readonly fecha: string;
  readonly dias: number;
  readonly tasaMensual: number;
  readonly capitalVencido: number;
  readonly mora: number;
  readonly pagoEstimado: number | null;
}

const diasEntre = (desde: string, hasta: string): number => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000;
const dinero = (valor: number) => Math.round(valor * 100) / 100;

/** Estimación simple sobre capital vencido pendiente; no genera asientos ni capitaliza intereses. */
export function moraDePrestamo(deuda: ApiObligation, hasta: string): readonly CuotaEnMora[] {
  const condiciones = deuda.terms;
  const ordinaria = tasaMensualDeObligacion(deuda);
  const meses = condiciones?.termMonths;
  const moratoria = condiciones?.lateMonthlyRate ?? condiciones?.lateMonthlyRateOverride ?? ordinaria;
  if (
    obligacionSaldada(deuda) ||
    !meses ||
    condiciones?.capitalSchedule ||
    condiciones?.cardMode != null ||
    ordinaria == null ||
    moratoria == null ||
    !Number.isFinite(ordinaria) ||
    !Number.isFinite(moratoria) ||
    ordinaria < 0 ||
    moratoria < 0 ||
    // Sin desglose del extracto, no volver a proyectar sobre intereses que ya figuran cargados.
    (deuda.interestOutstanding && parseMoney(deuda.interestOutstanding) > 0.005)
  )
    return [];

  const total = capitalDeObligacion(deuda);
  if (total <= 0) return [];
  const cuota = cuotaFija(total, enFraccion(ordinaria), meses);
  const tasaDiaria = Math.expm1((Math.log1p(moratoria) * 12) / 365);
  let capital = total;
  let suma = 0;
  const puntos = [...abonosDeObligacion(deuda)]
    .filter((pago) => pago.date <= hasta)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((pago) => ({ fecha: pago.date, amortizado: (suma += Math.max(0, -parseMoney(pago.principalDelta))) }));
  const atrasadas: CuotaEnMora[] = [];
  for (let numero = 1; numero <= meses; numero++) {
    const fecha = addMonthsToIso(deuda.openedOn, numero);
    if (fecha >= hasta) break;
    const amortizadoAnterior = total - capital;
    const interesOrdinario = capital * ordinaria;
    const capitalCuota = Math.min(capital, Math.max(0, cuota - interesOrdinario));
    capital -= capitalCuota;
    const pendienteDe = (acumulado: number) => Math.max(0, capitalCuota - Math.max(0, acumulado - amortizadoAnterior));
    const capitalVencido = pendienteDe(suma);
    if (capitalVencido <= 0.005) continue;
    let restante = capitalCuota;
    let inicio = fecha;
    let principalDias = 0;
    for (const pago of puntos) {
      if (pago.fecha <= fecha) {
        restante = pendienteDe(pago.amortizado);
        continue;
      }
      principalDias += restante * diasEntre(inicio, pago.fecha);
      restante = pendienteDe(pago.amortizado);
      inicio = pago.fecha;
    }
    principalDias += restante * diasEntre(inicio, hasta);
    const mora = dinero(principalDias * tasaDiaria);
    atrasadas.push({
      numero,
      fecha,
      dias: diasEntre(fecha, hasta),
      tasaMensual: moratoria,
      capitalVencido: dinero(capitalVencido),
      mora,
      // Si hubo un abono parcial, no se presume cuánto interés corriente falta pagar.
      pagoEstimado: capitalCuota - capitalVencido > 0.005 ? null : dinero(cuota + mora),
    });
  }
  return atrasadas;
}

export interface ProximoVencimientoConAtraso {
  readonly fecha: string;
  readonly cuotaNueva: number;
  readonly vencidoSinMora: number;
  readonly mora: number;
  readonly total: number;
}

/** Si no entra otro pago, la siguiente cuota suma el atraso y la mora; no se reamortiza el crédito. */
export function proximoVencimientoSinPagar(
  deuda: ApiObligation,
  hoy: string,
  atrasadasHoy: readonly CuotaEnMora[] = moraDePrestamo(deuda, hoy),
): ProximoVencimientoConAtraso | null {
  if (!atrasadasHoy.length) return null;
  const meses = deuda.terms?.termMonths;
  const cuotaNueva = cuotaDeObligacion(deuda);
  if (!meses || cuotaNueva == null || cuotaNueva <= 0) return null;
  let fecha: string | null = null;
  for (let numero = 1; numero <= meses; numero++) {
    const vencimiento = addMonthsToIso(deuda.openedOn, numero);
    if (vencimiento > hoy) {
      fecha = vencimiento;
      break;
    }
  }
  if (!fecha) return null;
  // No incorporar abonos futuros: este escenario supone que no se registra otro pago.
  const sinPagosFuturos = { ...deuda, entries: deuda.entries?.filter((asiento) => asiento.date <= hoy) };
  const atrasos = moraDePrestamo(sinPagosFuturos, fecha);
  if (!atrasos.length || atrasos.some((cuota) => cuota.pagoEstimado === null)) return null;
  const mora = dinero(atrasos.reduce((total, cuota) => total + cuota.mora, 0));
  const vencidoSinMora = dinero(atrasos.reduce((total, cuota) => total + (cuota.pagoEstimado ?? 0) - cuota.mora, 0));
  return { fecha, cuotaNueva, vencidoSinMora, mora, total: dinero(cuotaNueva + vencidoSinMora + mora) };
}
