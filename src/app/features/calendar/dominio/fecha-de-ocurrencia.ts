const FECHA_CONTABLE = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function hoyContableEnColombia(ahora = new Date()): string {
  return FECHA_CONTABLE.format(ahora);
}

export function esOcurrenciaConfirmable(ocurrencia: string, hoy = hoyContableEnColombia()): boolean {
  return ocurrencia <= hoy;
}

export function esFechaOcurridaValida(fecha: string, hoy = hoyContableEnColombia()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < '0001-01-02' || fecha > hoy) return false;
  const dia = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(dia.valueOf()) && dia.toISOString().slice(0, 10) === fecha;
}
