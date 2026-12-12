export interface CifraDeMetrica {
  readonly value: string;
  readonly monto?: number;
}

export function cifraDeMetrica(monto: number, dinero: (valor: number) => string): CifraDeMetrica {
  return { value: dinero(monto), monto };
}

export function valorVisibleDeMetrica(
  metrica: CifraDeMetrica,
  compacto: boolean,
  compactar: (valor: number) => string,
): string {
  return compacto && metrica.monto !== undefined ? compactar(metrica.monto) : metrica.value;
}
