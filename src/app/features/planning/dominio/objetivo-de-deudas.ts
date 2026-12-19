import { planDeAbonos, proyectar, type Deuda, type Flujo, type OrdenDeAbono, type Palanca } from '@shared/proyecciones';

const FLUJO_NEUTRO: Flujo = { ingresoMensual: 0, gastoMensual: 0, recorteDeGasto: 0, metaDeAhorro: 0 };
export const HORIZONTE_OBJETIVO_DEUDAS = 360;

// El simulador es mensual: una fecha se interpreta como el cierre de ese mes.
export function plazoDelObjetivo(hoy: string, fecha: string): number | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(fecha) || fecha <= hoy) return null;
  const [a, m] = hoy.split('-').map(Number);
  const [ao, mo] = fecha.split('-').map(Number);
  const meses = (ao - a) * 12 + mo - m + 1;
  return meses > 0 && meses <= HORIZONTE_OBJETIVO_DEUDAS ? meses : null;
}

export function abonoParaFecha(
  deudas: readonly Deuda[],
  meses: number,
  orden: OrdenDeAbono,
  eventos: readonly Palanca[],
): number | null {
  if (!Number.isInteger(meses) || meses < 1 || meses > HORIZONTE_OBJETIVO_DEUDAS) return null;
  if (!deudas.some((d) => d.saldo > 0)) return 0;
  if (deudas.some((d) => d.saldo > 0 && (d.desdeMes ?? 0) >= meses)) return null;

  const alcanza = (abono: number) =>
    proyectar(
      deudas,
      [...eventos, ...planDeAbonos(deudas, FLUJO_NEUTRO, meses, abono, orden, eventos)],
      FLUJO_NEUTRO,
      meses,
    ).mesSinDeudas !== null;
  if (alcanza(0)) return 0;

  let inferior = 0;
  let superior = Math.max(1, Math.ceil(deudas.reduce((suma, d) => suma + d.saldo, 0)));
  if (!Number.isSafeInteger(superior) || !alcanza(superior)) return null;
  while (superior - inferior > 1) {
    const medio = inferior + Math.floor((superior - inferior) / 2);
    if (alcanza(medio)) superior = medio;
    else inferior = medio;
  }
  return superior;
}
