export interface CifrasDeIndicadores {
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
  readonly tasaDeAhorro: number | null;
}

export interface BarrasDeIndicadores {
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
  readonly ahorro: number;
}

function proporcion(valor: number, referencia: number): number {
  return referencia > 0 ? Math.round((Math.abs(valor) / referencia) * 100) : 0;
}

export function barrasDeIndicadores(cifras: CifrasDeIndicadores): BarrasDeIndicadores {
  const referencia = Math.max(Math.abs(cifras.ingresos), Math.abs(cifras.gastos), Math.abs(cifras.neto));
  return {
    ingresos: proporcion(cifras.ingresos, referencia),
    gastos: proporcion(cifras.gastos, referencia),
    neto: proporcion(cifras.neto, referencia),
    ahorro: Math.min(100, Math.max(0, cifras.tasaDeAhorro ?? 0)),
  };
}
