import { cuotaFija, enPorcentaje } from '@core/utils/tasas';

export interface SupuestosDelEscenario {
  readonly saldoInicial: number;
  readonly ingresosMensuales: number;
  readonly gastosMensuales: number;
  readonly meses: number;
  readonly deudaInicial: number;
  readonly plazoDeuda: number;
  readonly tasaBase: number;
  readonly tasaAlta: number;
  readonly abonoExtra: number;
}

export interface PuntoDelEscenario {
  readonly mes: number;
  readonly central: number;
  readonly conAbono: number;
  readonly tasaMayor: number;
}

export const MESES_MAXIMOS_DEL_ESCENARIO = 12;
export const PLAZO_MAXIMO_DEL_ESCENARIO = 360;
export const TASA_MAXIMA_DEL_ESCENARIO = 100;

function simular(s: SupuestosDelEscenario, tasaMensual: number, abono: number): number[] {
  const cuota = cuotaFija(s.deudaInicial, enPorcentaje(tasaMensual), s.plazoDeuda);
  let caja = s.saldoInicial;
  let pendiente = s.deudaInicial;
  const serie = [caja];
  for (let mes = 1; mes <= s.meses; mes++) {
    const totalDeuda = pendiente * (1 + tasaMensual / 100);
    const pago = mes === s.plazoDeuda ? totalDeuda : Math.min(cuota, totalDeuda);
    const extra = mes === 1 ? Math.min(abono, Math.max(0, totalDeuda - pago)) : 0;
    pendiente = Math.max(0, totalDeuda - pago - extra);
    caja += s.ingresosMensuales - s.gastosMensuales - pago - extra;
    serie.push(caja);
  }
  return serie;
}

/** Capital y cuota fijos bajo supuestos explícitos. El abono posterior a la cuota 1 reduce plazo, no cuota. */
export function proyectarEscenario(s: SupuestosDelEscenario): readonly PuntoDelEscenario[] {
  if (
    !Object.values(s).every(Number.isFinite) ||
    !Number.isInteger(s.meses) ||
    s.meses < 1 ||
    s.meses > MESES_MAXIMOS_DEL_ESCENARIO ||
    !Number.isInteger(s.plazoDeuda) ||
    s.plazoDeuda < 1 ||
    s.plazoDeuda > PLAZO_MAXIMO_DEL_ESCENARIO ||
    s.ingresosMensuales < 0 ||
    s.gastosMensuales < 0 ||
    s.deudaInicial < 0 ||
    s.abonoExtra < 0 ||
    s.abonoExtra > s.deudaInicial ||
    s.tasaBase < 0 ||
    s.tasaAlta < s.tasaBase ||
    s.tasaAlta > TASA_MAXIMA_DEL_ESCENARIO
  )
    return [];

  const base = simular(s, s.tasaBase, 0);
  const conAbono = simular(s, s.tasaBase, s.abonoExtra);
  const tasaMayor = simular(s, s.tasaAlta, 0);
  if (![...base, ...conAbono, ...tasaMayor].every(Number.isFinite)) return [];
  return base.map((central, mes) => ({ mes, central, conAbono: conAbono[mes], tasaMayor: tasaMayor[mes] }));
}
