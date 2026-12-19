export function fechaCorta(iso: string, locale: string, dia: 'numeric' | '2-digit' = 'numeric'): string {
  const fecha = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, { day: dia, month: 'short', timeZone: 'UTC' }).format(fecha);
}
