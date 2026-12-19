import type { AccionPrevistaDelPlan } from './ejecucion-del-plan';

export interface CuotaPropuestaParaEjecutar {
  readonly id: string;
  readonly nombre: string;
  readonly abono: number;
  readonly tipo: string;
  readonly datosIncompletos: boolean;
}
interface PuntoDeMeta {
  readonly id: string;
  readonly aporte: number;
  readonly uso: number;
}
interface PuntoDeCdt {
  readonly id: string;
  readonly constitucion: number;
}
export interface FuenteDeAccionesDelPlan {
  readonly planId: string;
  readonly hoy: string;
  readonly moneda: string;
  readonly pagos?: readonly {
    readonly id: string;
    readonly propuesta: { readonly detalle: readonly CuotaPropuestaParaEjecutar[] };
  }[];
  readonly meta?: { readonly nombre: string; readonly puntos: readonly PuntoDeMeta[] };
  readonly cdt?: { readonly nombre: string; readonly puntos: readonly PuntoDeCdt[] };
}

/** Convierte el resultado calculado en opciones de la vista previa. No guarda ni ejecuta. */
export function prepararAccionesDelPlan(entrada: FuenteDeAccionesDelPlan): readonly AccionPrevistaDelPlan[] {
  if (!entrada.planId.trim() || !/^[A-Z]{3}$/.test(entrada.moneda)) return [];
  const acciones: AccionPrevistaDelPlan[] = [];
  function incluir(
    tipo: AccionPrevistaDelPlan['tipo'],
    mes: string,
    monto: number,
    nombre: string,
    destinoId?: string,
  ) {
    if (
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ||
      mes < entrada.hoy.slice(0, 7) ||
      !Number.isFinite(monto) ||
      monto <= 0 ||
      !nombre.trim()
    )
      return;
    const clave = [entrada.planId, tipo, mes, destinoId ?? ''].map(encodeURIComponent).join(':');
    acciones.push({ clave, tipo, mes, monto, nombre, moneda: entrada.moneda, destinoId });
  }
  for (const fila of entrada.pagos ?? []) {
    for (const pago of fila.propuesta.detalle) {
      if (pago.tipo !== 'hipotetica' && !pago.datosIncompletos && pago.id.trim()) {
        incluir('abono', fila.id, pago.abono, pago.nombre, pago.id);
      }
    }
  }
  if (entrada.meta) {
    for (const punto of entrada.meta.puntos) {
      incluir('ahorro', punto.id, punto.aporte, entrada.meta.nombre);
      incluir('compra', punto.id, punto.uso, entrada.meta.nombre);
    }
  }
  if (entrada.cdt) {
    for (const punto of entrada.cdt.puntos) incluir('inversion', punto.id, punto.constitucion, entrada.cdt.nombre);
  }
  return acciones.sort((a, b) => a.mes.localeCompare(b.mes) || a.clave.localeCompare(b.clave));
}
