import type { Account } from '@core/state';

export function elementosDelCarrusel(cuentas: readonly Account[]): Account[] {
  return [
    ...cuentas.filter((cuenta) => cuenta.type !== 'credit'),
    ...cuentas.filter((cuenta) => cuenta.type === 'credit'),
  ];
}

export function cuentaEnIndice(elementos: readonly Account[], indice: number): Account | null {
  return elementos[indice] ?? null;
}

export function indiceAjustado(indice: number, total: number, conTarjetaDeAgregar: boolean): number {
  const ultimo = Math.max(0, total - (conTarjetaDeAgregar ? 0 : 1));
  return Math.max(0, Math.min(indice, ultimo));
}
