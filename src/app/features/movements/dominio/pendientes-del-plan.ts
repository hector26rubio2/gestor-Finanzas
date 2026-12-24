import type { Compromiso } from '@core/compromisos';
import { addDaysToIso, addMonthsToIso } from '@core/utils/dates';
import type { ApiAccionDelPlan, ObjetivoDeEjecucion } from '@features/planning/componentes/ejecucion-del-plan.api';

export type AccionesPorObjetivo = Partial<Record<ObjetivoDeEjecucion, readonly ApiAccionDelPlan[]>>;

export function pendientesDelPlan(acciones: AccionesPorObjetivo, hoy: string, dias: number): Compromiso[] {
  const mesActual = hoy.slice(0, 7);
  const limite = addDaysToIso(hoy, dias);
  return Object.values(acciones)
    .flat()
    .filter((accion) => !accion.confirmedAt && accion.month <= limite)
    .map((accion) => {
      const mes = accion.month.slice(0, 7);
      return {
        id: `accion-de-plan:${accion.id}`,
        fecha: addDaysToIso(addMonthsToIso(`${mes}-01`, 1), -1),
        tipo: 'accion-de-plan',
        titulo: accion.name,
        monto: accion.amount,
        moneda: accion.currency,
        cuentaId: accion.targetId ?? null,
        origenId: accion.id,
        estado: mes < mesActual ? 'vencido' : mes === mesActual ? 'pendiente' : 'programado',
      };
    });
}

export function objetivoDelPendiente(acciones: AccionesPorObjetivo, id: string): ObjetivoDeEjecucion | null {
  const objetivos = Object.keys(acciones) as ObjetivoDeEjecucion[];
  return objetivos.find((objetivo) => acciones[objetivo]?.some((accion) => accion.id === id)) ?? null;
}
