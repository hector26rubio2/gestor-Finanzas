import type { ApiObligation } from '@core/api/obligations.api';
import {
  OBLIGACION_SALDADA,
  abonosDeObligacion,
  capitalDeObligacion,
  cuotaDeObligacion,
  cuotasCubiertas,
} from '@core/compromisos';
import { cuotaEnCurso } from '@core/modelo/mappers/movements.mapper';
import { parseMoney } from '@core/utils/money';
import { addMonthsToIso } from '@core/utils/dates';

export interface AbonoDeDeuda {
  fecha: string;
  monto: number;
  nota: string | null;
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
  cuotaActual: number | null;
  totalCuotas: number | null;
  cuotasRestantes: number | null;
  pendiente: number;
  tarjeta: string | null;
  pagos: number;
  abonos: AbonoDeDeuda[];
  saldada: boolean;
  abiertaEl: string;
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
    const pagos = totalCuotas ? cuotasCubiertas(o) : abonos.length;
    return {
      id: o.id,
      personaId: o.counterparty.id,
      persona: o.counterparty.name,
      descripcion: o.description,
      direccion: o.direction === 1 ? 'owed' : 'owing',
      moneda: o.currency,
      valor,
      producto: o.terms?.product ?? null,
      tasaMensual: o.terms?.monthlyRate == null ? null : Math.round(o.terms.monthlyRate * 1e6) / 1e4,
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
        .map((a) => ({ fecha: a.date, monto: Math.abs(parseMoney(a.principalDelta)), nota: a.note?.trim() || null }))
        .sort((a, b) => b.fecha.localeCompare(a.fecha)),
      saldada: o.status === OBLIGACION_SALDADA,
      abiertaEl: o.openedOn,
    };
  });
}

export function comportamientoDePago(deudas: readonly DeudaConPersona[]): Comportamiento {
  const abiertas = deudas.filter((d) => !d.saldada);
  if (!abiertas.length) return { estado: 'sinDeudas', atrasadas: 0 };
  const conPlazo = abiertas.filter((d) => d.totalCuotas && d.cuotaActual);
  if (!conPlazo.length) return { estado: 'sinPlazo', atrasadas: 0 };
  const atrasadas = conPlazo.reduce((total, d) => total + Math.max(0, d.cuotaActual! - 1 - d.pagos), 0);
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
