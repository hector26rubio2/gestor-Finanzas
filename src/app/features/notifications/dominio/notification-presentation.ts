import type { IconName } from '@ui/icon';

export type TipoDeAviso = 'vencimiento' | 'deuda' | 'presupuesto' | 'sistema' | 'general';

export interface PresentacionDeAviso {
  readonly icono: IconName;
  readonly tono: string;
  readonly ruta: string | null;
}

const PRESENTACION: Readonly<Record<TipoDeAviso, PresentacionDeAviso>> = {
  vencimiento: { icono: 'calendar', tono: 'bg-warning-soft text-warning', ruta: '/calendar' },
  deuda: { icono: 'users', tono: 'bg-danger-soft text-destructive', ruta: '/people' },
  presupuesto: { icono: 'planning', tono: 'bg-info-soft text-primary', ruta: '/planning' },
  sistema: { icono: 'shield', tono: 'bg-accent text-primary', ruta: null },
  general: { icono: 'notifications', tono: 'bg-muted text-muted-foreground', ruta: null },
};

export function tipoDeAviso(kind: string): TipoDeAviso {
  if (/^(payment|due|bill|vencimiento)\b/.test(kind)) return 'vencimiento';
  if (/^(debt|loan|deuda)\b/.test(kind)) return 'deuda';
  if (/^(budget|presupuesto)\b/.test(kind)) return 'presupuesto';
  if (/^(permissions|roles|organization|system)\b/.test(kind)) return 'sistema';
  return 'general';
}

export const presentacionDeAviso = (kind: string): PresentacionDeAviso => PRESENTACION[tipoDeAviso(kind)];

export const rutaDeOrigen = (kind: string): string | null => presentacionDeAviso(kind).ruta;
