import type { Account } from '@core/state';

const COLORES_DE_TARJETA = ['#4338ca', '#0f766e', '#9a3412', '#9f1239', '#1d4ed8', '#6d28d9'] as const;

export function colorDeTarjeta(tarjeta: Pick<Account, 'id' | 'color'>, posicion: number): string {
  return tarjeta.color || COLORES_DE_TARJETA[posicion % COLORES_DE_TARJETA.length];
}

export function colorDeCuentaEnUltra(cuenta: Pick<Account, 'id' | 'type' | 'color'>): string {
  if (cuenta.type !== 'credit') return cuenta.color || 'var(--hero-gradient)';
  let indice = 0;
  for (const letra of cuenta.id) {
    indice = (indice * 31 + letra.charCodeAt(0)) % COLORES_DE_TARJETA.length;
  }
  return colorDeTarjeta(cuenta, indice);
}
