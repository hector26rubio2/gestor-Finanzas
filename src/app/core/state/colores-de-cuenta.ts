import type { Account } from '@core/modelo/view-model';

export const COLORES_DE_CUENTA = [
  { id: 'indigo', valor: '#4338ca' },
  { id: 'teal', valor: '#0f766e' },
  { id: 'terracotta', valor: '#9a3412' },
  { id: 'burgundy', valor: '#9f1239' },
  { id: 'blue', valor: '#1d4ed8' },
  { id: 'violet', valor: '#6d28d9' },
] as const;

function esColorDeCuenta(valor: string | null): valor is (typeof COLORES_DE_CUENTA)[number]['valor'] {
  return COLORES_DE_CUENTA.some((color) => color.valor === valor);
}

export function alcanceDeColor(usuarioId?: string, organizacionId?: string): string | null {
  return usuarioId && organizacionId ? `${usuarioId}|${organizacionId}` : null;
}

function clave(alcance: string, cuenta: Pick<Account, 'id' | 'type'>): string {
  const tipo = cuenta.type === 'credit' ? 'tarjeta' : 'cuenta';
  return `finanzas.colores-de-cuenta.v1:${alcance}:${tipo}:${cuenta.id}`;
}

export function recuperarColor<T extends Account>(alcance: string | null, cuenta: T): T {
  if (!alcance) return cuenta;
  try {
    const guardado = localStorage.getItem(clave(alcance, cuenta));
    return esColorDeCuenta(guardado) ? { ...cuenta, color: guardado } : cuenta;
  } catch {
    return cuenta;
  }
}

export function guardarColor<T extends Account>(alcance: string | null, cuenta: T, color?: string | null): T {
  if (color === undefined || !alcance || (color !== null && !esColorDeCuenta(color))) return cuenta;
  try {
    const identificador = clave(alcance, cuenta);
    if (color === null) localStorage.removeItem(identificador);
    else localStorage.setItem(identificador, color);
  } catch {
    // Cuando el navegador bloquea el almacenamiento, solo se aplica a la sesión.
  }
  return { ...cuenta, color: color ?? undefined };
}
