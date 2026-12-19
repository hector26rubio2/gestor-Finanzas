export type OrigenDeLiquidez =
  'presupuesto' | 'historial' | 'recurrente' | 'tarjeta' | 'credito' | 'cobro' | 'propuesta';

export interface PartidaDeLiquidez {
  readonly id: string;
  readonly nombre: string;
  readonly monto: number;
  readonly origen: OrigenDeLiquidez;
  readonly fecha?: string;
  readonly fechaOrigen?: string;
  readonly categoria?: string;
}

export interface MesDeLiquidez {
  readonly id: string;
  readonly partidas: readonly PartidaDeLiquidez[];
  readonly cambios: readonly PartidaDeLiquidez[];
  readonly flujo: number;
  readonly saldo: number;
  readonly flujoPropuesto: number;
  readonly saldoPropuesto: number;
}

const redondear = (n: number) => Math.round(n * 100) / 100;
const sumar = (partidas: readonly PartidaDeLiquidez[]) => partidas.reduce((total, p) => total + p.monto, 0);

export function proyectarLiquidez(
  disponible: number,
  meses: readonly { id: string; partidas: readonly PartidaDeLiquidez[]; cambios: readonly PartidaDeLiquidez[] }[],
): MesDeLiquidez[] {
  let saldo = disponible;
  let saldoPropuesto = disponible;
  return meses.map((mes) => {
    const flujo = redondear(sumar(mes.partidas));
    const flujoPropuesto = redondear(flujo + sumar(mes.cambios));
    saldo = redondear(saldo + flujo);
    saldoPropuesto = redondear(saldoPropuesto + flujoPropuesto);
    return { ...mes, flujo, saldo, flujoPropuesto, saldoPropuesto };
  });
}

export function montoRestanteDelMes(total: number, registrado: number, programado: number): number {
  return Math.max(0, redondear(total - registrado - programado));
}

export function mesDeCumplimiento(fecha: string, hoy: string): string {
  return (fecha < hoy ? hoy : fecha).slice(0, 7);
}

export function mesMasAjustado(meses: readonly MesDeLiquidez[]): MesDeLiquidez | undefined {
  return meses.reduce<MesDeLiquidez | undefined>(
    (menor, mes) => (!menor || mes.saldoPropuesto < menor.saldoPropuesto ? mes : menor),
    undefined,
  );
}
