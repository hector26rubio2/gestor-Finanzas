export function fechaCorta(iso: string, locale: string, dia: 'numeric' | '2-digit' = 'numeric'): string {
  const fecha = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { day: dia, month: 'short', timeZone: 'UTC' }).format(fecha);
}

/** Localiza una fecha de calendario con año sin desplazar el día por zona horaria. */
export function fechaCompleta(iso: string, locale: string): string {
  const fecha = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(fecha.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(fecha);
}
