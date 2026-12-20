import type { Movement } from '@core/state';
import { esGasto, montoDeGasto } from '@core/state';
import type { Rango } from '@shared/historia';
import { addMonthsToIso } from '@core/utils/dates';
import { variacionDeReporte, type VariacionDeReporte } from './comparacion-de-periodos';

export interface CambioDeRecurrencia extends VariacionDeReporte {
  readonly id: string;
  readonly nombre: string;
}

interface RecurrenciaRegistrada {
  readonly nombre: string;
  readonly fecha: string;
  readonly monto: number;
}

export function gastosSegunVinculo(movimientos: readonly Movement[], periodo: Rango) {
  const recurrencias = new Map<string, RecurrenciaRegistrada>();
  const meses = new Map<string, { recurrente: number; sinVinculo: number }>();
  let recurrente = 0;
  let sinVinculo = 0;
  for (const movimiento of movimientos) {
    if (movimiento.date < periodo.start || movimiento.date > periodo.end || !esGasto(movimiento)) continue;
    const monto = montoDeGasto(movimiento);
    const mes = movimiento.date.slice(0, 7);
    const montosDelMes = meses.get(mes) ?? { recurrente: 0, sinVinculo: 0 };
    meses.set(mes, montosDelMes);
    // Sólo las ocurrencias registradas tienen un vínculo de libro. No clasificar por descripción ni frecuencia.
    if (!movimiento.recurrenceId) {
      sinVinculo += monto;
      montosDelMes.sinVinculo += monto;
      continue;
    }
    recurrente += monto;
    montosDelMes.recurrente += monto;
    const anterior = recurrencias.get(movimiento.recurrenceId);
    recurrencias.set(movimiento.recurrenceId, {
      nombre: (anterior && anterior.fecha > movimiento.date ? anterior.nombre : movimiento.description).trim(),
      fecha: anterior && anterior.fecha > movimiento.date ? anterior.fecha : movimiento.date,
      monto: (anterior?.monto ?? 0) + monto,
    });
  }
  return { recurrente, sinVinculo, recurrencias, meses };
}

export function cambiosDeRecurrencias(
  actuales: ReadonlyMap<string, RecurrenciaRegistrada>,
  anteriores: ReadonlyMap<string, RecurrenciaRegistrada>,
): readonly CambioDeRecurrencia[] {
  return [...new Set([...actuales.keys(), ...anteriores.keys()])]
    .map((id) => ({
      id,
      nombre: actuales.get(id)?.nombre || anteriores.get(id)?.nombre || '',
      ...variacionDeReporte(actuales.get(id)?.monto ?? 0, anteriores.get(id)?.monto ?? 0),
    }))
    .sort((a, b) => Math.abs(b.diferencia) - Math.abs(a.diferencia) || a.nombre.localeCompare(b.nombre));
}

export interface MesDeRecurrencias {
  readonly mesActual: string;
  readonly mesAnterior: string;
  readonly recurrente: VariacionDeReporte;
  readonly sinVinculo: VariacionDeReporte;
}

export function compararRecurrenciasMesAMes(
  actual: ReturnType<typeof gastosSegunVinculo>,
  anterior: ReturnType<typeof gastosSegunVinculo>,
  rangoActual: Rango,
  rangoAnterior: Rango,
): readonly MesDeRecurrencias[] {
  const meses: MesDeRecurrencias[] = [];
  const inicioActual = rangoActual.start.slice(0, 7) + '-01';
  const inicioAnterior = rangoAnterior.start.slice(0, 7) + '-01';
  const cierre = rangoActual.end.slice(0, 7);
  for (let i = 0; i < 12; i++) {
    const mesActual = addMonthsToIso(inicioActual, i).slice(0, 7);
    if (mesActual > cierre) break;
    const mesAnterior = addMonthsToIso(inicioAnterior, i).slice(0, 7);
    const a = actual.meses.get(mesActual);
    const p = anterior.meses.get(mesAnterior);
    meses.push({
      mesActual,
      mesAnterior,
      recurrente: variacionDeReporte(a?.recurrente ?? 0, p?.recurrente ?? 0),
      sinVinculo: variacionDeReporte(a?.sinVinculo ?? 0, p?.sinVinculo ?? 0),
    });
  }
  return meses;
}
