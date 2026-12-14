import type { Movement } from '@core/state';

export function categoriasFrecuentes(movimientos: readonly Movement[], limite: number): string[] {
  const cuentas = new Map<string, number>();
  for (const movimiento of movimientos) {
    if (!movimiento.category) continue;
    cuentas.set(movimiento.category, (cuentas.get(movimiento.category) ?? 0) + 1);
  }
  return [...cuentas.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([categoria]) => categoria);
}
