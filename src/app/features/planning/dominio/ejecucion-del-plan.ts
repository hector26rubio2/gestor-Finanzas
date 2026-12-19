export type TipoDeAccionDelPlan = 'abono' | 'compra' | 'ahorro' | 'inversion';

export interface AccionPrevistaDelPlan {
  readonly clave: string;
  readonly tipo: TipoDeAccionDelPlan;
  readonly mes: string;
  readonly nombre: string;
  readonly monto: number;
  readonly moneda: string;
  readonly destinoId?: string;
}

export interface EvidenciaDeAccionDelPlan {
  readonly movimientoId: string;
  readonly fecha: string;
  readonly monto: number;
  readonly moneda: string;
}

export interface AccionEnEjecucion extends AccionPrevistaDelPlan {
  readonly evidencia?: EvidenciaDeAccionDelPlan;
  readonly cancelada?: boolean;
}

export type EstadoDeAccion = 'pendiente' | 'vencida' | 'cumplida' | 'cancelada';

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONEDA = /^[A-Z]{3}$/;
const montoValido = (monto: number): boolean => Number.isFinite(monto) && monto > 0;
const fechaValida = (fecha: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(fecha) &&
  Number.isFinite(Date.parse(fecha)) &&
  new Date(fecha).toISOString().slice(0, 10) === fecha;

export function estadoDeAccion(accion: AccionEnEjecucion, hoy: string): EstadoDeAccion {
  if (accion.evidencia) return 'cumplida';
  if (accion.cancelada) return 'cancelada';
  // Cuando solo se indicó el mes, el compromiso vence al terminar ese mes.
  return accion.mes < hoy.slice(0, 7) ? 'vencida' : 'pendiente';
}

export function incorporarAccionesDelPlan(
  historial: readonly AccionEnEjecucion[],
  propuestas: readonly AccionPrevistaDelPlan[],
  hoy: string,
): readonly AccionEnEjecucion[] {
  const claves = new Set(historial.map((x) => x.clave));
  const nuevas: AccionEnEjecucion[] = [];
  for (const propuesta of propuestas) {
    if (
      !propuesta.clave.trim() ||
      !propuesta.nombre.trim() ||
      !MES.test(propuesta.mes) ||
      propuesta.mes < hoy.slice(0, 7) ||
      !montoValido(propuesta.monto) ||
      !MONEDA.test(propuesta.moneda) ||
      claves.has(propuesta.clave)
    )
      continue;
    claves.add(propuesta.clave);
    nuevas.push({
      clave: propuesta.clave,
      tipo: propuesta.tipo,
      mes: propuesta.mes,
      nombre: propuesta.nombre,
      monto: propuesta.monto,
      moneda: propuesta.moneda,
      destinoId: propuesta.destinoId,
    });
  }
  return nuevas.length ? [...historial, ...nuevas] : historial;
}

/** Solo refleja evidencia ya validada por el registro de movimientos; no crea asientos. */
export function reflejarMovimientoConfirmado(
  historial: readonly AccionEnEjecucion[],
  clave: string,
  evidencia: EvidenciaDeAccionDelPlan,
): readonly AccionEnEjecucion[] {
  const accion = historial.find((x) => x.clave === clave);
  if (
    !accion ||
    accion.cancelada ||
    accion.evidencia ||
    !evidencia.movimientoId.trim() ||
    !fechaValida(evidencia.fecha) ||
    !montoValido(evidencia.monto) ||
    evidencia.moneda !== accion.moneda ||
    historial.some((x) => x.evidencia?.movimientoId === evidencia.movimientoId)
  )
    return historial;
  return historial.map((x) => (x === accion ? { ...x, evidencia: { ...evidencia } } : x));
}
