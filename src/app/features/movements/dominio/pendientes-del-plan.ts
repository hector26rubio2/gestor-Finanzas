import type { Compromiso } from '@core/compromisos';

import type { ApiAccionDelPlan, ObjetivoDeEjecucion } from '@features/planning/componentes/ejecucion-del-plan.api';

export type AccionesPorObjetivo = Partial<Record<ObjetivoDeEjecucion, readonly ApiAccionDelPlan[]>>;

export function pendientesDelPlan(acciones: AccionesPorObjetivo, hoy: string): Compromiso[] {
  const mesActual = hoy.slice(0, 7);

  return Object.values(acciones)
    .flat()
    .filter((accion) => !accion.confirmedAt)
    .map((accion) => {
      const mes = accion.month.slice(0, 7);
      return {
        id: `accion-de-plan:${accion.id}`,
        // El día 01 es la clave de ordenación del mes, no una fecha de vencimiento.
        fecha: accion.month,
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
