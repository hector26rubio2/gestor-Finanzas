import { todayIso } from '@core/utils/dates';

export function esOcurrenciaConfirmable(ocurrencia: string, hoy = todayIso()): boolean {
  return ocurrencia <= hoy;
}

export function esFechaOcurridaValida(fecha: string, hoy = todayIso()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < '0001-01-02' || fecha > hoy) return false;
  const dia = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(dia.valueOf()) && dia.toISOString().slice(0, 10) === fecha;
}
