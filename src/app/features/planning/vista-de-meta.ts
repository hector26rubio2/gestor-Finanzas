export interface EntradaDeMeta {
  readonly actual: number;
  readonly total: number;
  readonly fechaObjetivo: string | null;
  readonly locale: string;
}

export interface VistaDeMeta {
  readonly definida: boolean;
  readonly completa: boolean;
  readonly porcentaje: number;
  readonly faltan: number;
  readonly fecha: string | null;
}

function fechaDeMeta(iso: string | null, locale: string): string | null {
  if (!iso) return null;
  const fecha = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(fecha);
}

export function vistaDeMeta(entrada: EntradaDeMeta): VistaDeMeta {
  if (entrada.total <= 0) return { definida: false, completa: false, porcentaje: 0, faltan: 0, fecha: null };
  const porcentaje = Math.min(100, Math.max(0, Math.round((entrada.actual / entrada.total) * 100)));
  return {
    definida: true,
    completa: entrada.actual >= entrada.total,
    porcentaje,
    faltan: Math.max(0, entrada.total - entrada.actual),
    fecha: fechaDeMeta(entrada.fechaObjetivo, entrada.locale),
  };
}
