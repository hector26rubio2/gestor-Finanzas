import type { ApiObligation } from '@core/api/obligations.api';
import {
  obligacionReversada,
  obligacionSaldada,
  abonosDeObligacion,
  capitalDeObligacion,
  cuotaDeObligacion,
  moraDePrestamo,
  derivarCompromisos,
  type Compromiso,
  type CuotaEnMora,
  cuotasCubiertas,
  tasaMensualDeObligacion,
} from '@core/compromisos';
import { cuotaEnCurso } from '@core/modelo/mappers/movements.mapper';
import { parseMoney } from '@core/utils/money';
import { addMonthsToIso } from '@core/utils/dates';

export interface AbonoDeDeuda {
  fecha: string;
  monto: number;
  nota: string | null;
  movimientoId: string | null;
  interes?: number;
  moraPagada?: number;
}

export interface DeudaConPersona {
  id: string;
  personaId: string;
  persona: string;
  descripcion: string | null;
  direccion: 'owed' | 'owing';
  moneda: string;
  valor: number;
  cuota: number | null;
  producto: number | null;
  tasaMensual: number | null;
  tasaMoraMensualPropia?: number | null;
  moraEstimada?: number;
  cuotasEnMora?: readonly CuotaEnMora[];
  interesPendienteRegistrado?: number;
  cuotaActual: number | null;
  totalCuotas: number | null;
  cuotasRestantes: number | null;
  pendiente: number;
  tarjeta: string | null;
  pagos: number;
  abonos: AbonoDeDeuda[];
  cronograma: readonly Compromiso[];
  saldada: boolean;
  reversada?: boolean;
  abiertaEl: string;
}

export interface PagoDeCuotaVinculado {
  readonly vencimiento: string;
  readonly pagadoEl: string;
  readonly numero: number | null;
  readonly total: number | null;
  readonly diasDeAtraso: number;
  readonly estado: 'early' | 'onTime' | 'late';
}

export function cuotasCubiertasPorMovimiento(
  deuda: DeudaConPersona,
  movimientoId: string,
): readonly PagoDeCuotaVinculado[] {
  return deuda.cronograma.flatMap((cuota) => {
    const pago = cuota.pagoQueCompleto;
    if (!pago || pago.movimientoId !== movimientoId) return [];
    const diferencia = (Date.parse(pago.fecha) - Date.parse(cuota.fecha)) / 86_400_000;
    return [
      {
        vencimiento: cuota.fecha,
        pagadoEl: pago.fecha,
        numero: cuota.numeroDeCuota ?? null,
        total: cuota.totalDeCuotas ?? null,
        diasDeAtraso: Math.max(0, diferencia),
        estado: diferencia > 0 ? 'late' : diferencia < 0 ? 'early' : 'onTime',
      },
    ];
  });
}

export interface Comportamiento {
  estado: 'alDia' | 'atrasado' | 'sinPlazo' | 'sinDeudas';
  atrasadas: number;
}

export function deudasDe(obligaciones: readonly ApiObligation[], hoy: string): DeudaConPersona[] {
  return obligaciones.map((o) => {
    const valor = capitalDeObligacion(o);
    const cronograma = o.terms?.capitalSchedule;
    const totalCuotas = cronograma?.plan.remainingPayments ?? o.terms?.termMonths ?? null;
    const abonos = abonosDeObligacion(o);
    const cuota = cuotaDeObligacion(o);
    const tasaMensual = tasaMensualDeObligacion(o);
    const pagos = totalCuotas ? cuotasCubiertas(o) : abonos.length;
    const cuotasEnMora = moraDePrestamo(o, hoy);
    return {
      id: o.id,
      personaId: o.counterparty.id,
      persona: o.counterparty.name,
      descripcion: o.description,
      direccion: o.direction === 1 ? 'owed' : 'owing',
      moneda: o.currency,
      valor,
      producto: o.terms?.product ?? null,
      tasaMensual: tasaMensual === null ? null : Math.round(tasaMensual * 1e6) / 1e4,
      tasaMoraMensualPropia: o.terms?.lateMonthlyRateOverride == null ? null : o.terms.lateMonthlyRateOverride * 100,
      moraEstimada: cuotasEnMora.reduce((suma, cuota) => suma + cuota.mora, 0),
      cuotasEnMora,
      interesPendienteRegistrado: o.interestOutstanding ? Math.max(0, parseMoney(o.interestOutstanding)) : undefined,
      cuota,
      cuotaActual: totalCuotas
        ? cuotaEnCurso(cronograma ? addMonthsToIso(cronograma.firstPayment, -1) : o.openedOn, totalCuotas, hoy)
        : null,
      totalCuotas,
      cuotasRestantes: totalCuotas ? Math.max(0, totalCuotas - pagos) : null,
      pendiente: parseMoney(o.totalOutstanding),
      tarjeta: o.terms?.borrowedCardName ?? null,
      pagos,
      abonos: abonos
        .map((a) => ({
          fecha: a.date,
          monto: Math.abs(parseMoney(a.principalDelta)),
          nota: a.note?.trim() || null,
          movimientoId: a.movement ?? null,
          ...(a.interestDelta ? { interes: Math.abs(parseMoney(a.interestDelta)) } : {}),
          ...(a.lateInterestPaid ? { moraPagada: Math.abs(parseMoney(a.lateInterestPaid)) } : {}),
        }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
      cronograma: derivarCompromisos({
        desde: o.openedOn,
        hasta: totalCuotas
          ? cronograma
            ? addMonthsToIso(cronograma.firstPayment, totalCuotas - 1)
            : addMonthsToIso(o.openedOn, totalCuotas)
          : (o.dueOn ?? o.openedOn),
        hoy,
        tarjetas: [],
        deudaDeTarjeta: () => 0,
        ocurrencias: [],
        recurrentes: [],
        obligaciones: [o],
      }),
      reversada: obligacionReversada(o),
      saldada: obligacionSaldada(o),
      abiertaEl: o.openedOn,
    };
  });
}

export function comportamientoDePago(deudas: readonly DeudaConPersona[]): Comportamiento {
  const abiertas = deudas.filter((d) => !d.saldada);
  if (!abiertas.length) return { estado: 'sinDeudas', atrasadas: 0 };
  const conPlazo = abiertas.filter((d) => d.totalCuotas && d.cuotaActual);
  if (!conPlazo.length) return { estado: 'sinPlazo', atrasadas: 0 };
  const atrasadas = conPlazo.reduce((total, d) => total + d.cronograma.filter((c) => c.estado === 'vencido').length, 0);
  return atrasadas > 0 ? { estado: 'atrasado', atrasadas } : { estado: 'alDia', atrasadas: 0 };
}

export function masAtrasado(deudas: readonly DeudaConPersona[]): { persona: string; atrasadas: number } | null {
  const porPersona = new Map<string, DeudaConPersona[]>();
  for (const deuda of deudas) porPersona.set(deuda.personaId, [...(porPersona.get(deuda.personaId) ?? []), deuda]);
  let peor: { persona: string; atrasadas: number } | null = null;
  for (const suyas of porPersona.values()) {
    const persona = suyas[0].persona;
    const { atrasadas } = comportamientoDePago(suyas);
    if (atrasadas > (peor?.atrasadas ?? 0)) peor = { persona, atrasadas };
  }
  return peor;
}

export function ultimoMovimiento(deudas: readonly DeudaConPersona[]): string | null {
  const fechas = deudas.flatMap((d) => [d.abiertaEl, ...d.abonos.map((a) => a.fecha)]);
  return fechas.length ? fechas.reduce((a, b) => (a > b ? a : b)) : null;
}

export interface ProgresoDeCuotas {
  pagadas: number;
  total: number;
  porcentaje: number;
}

export function progresoDeCuotas(deuda: DeudaConPersona): ProgresoDeCuotas | null {
  if (!deuda.totalCuotas) return null;
  return {
    pagadas: deuda.pagos,
    total: deuda.totalCuotas,
    porcentaje: Math.min(100, (deuda.pagos / deuda.totalCuotas) * 100),
  };
}
