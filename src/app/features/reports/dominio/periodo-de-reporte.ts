import { addMonthsToIso, monthRange } from '@core/utils/dates';

export const esMesDeReporte = (mes: string): boolean => /^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(mes);

export function periodoDeReporte(hoy: string, mesPedido: string, cantidad: number) {
  const mesActual = hoy.slice(0, 7);
  const mes = esMesDeReporte(mesPedido) && mesPedido <= mesActual ? mesPedido : mesActual;
  const periodos = Array.from({ length: cantidad }, (_, indice) =>
    addMonthsToIso(`${mes}-01`, indice - cantidad + 1).slice(0, 7),
  );
  return {
    mes,
    historico: mes < mesActual,
    periodos,
    rango: { start: `${periodos[0]}-01`, end: mes < mesActual ? monthRange(mes).end : hoy },
  };
}

export function rangoDeReferencia(
  hoy: string,
  base: ReturnType<typeof periodoDeReporte>,
  mes: string,
  cantidad: number,
) {
  if (!esMesDeReporte(mes) || mes > hoy.slice(0, 7) || mes === base.mes) return null;
  const referencia = periodoDeReporte(hoy, mes, cantidad);
  const fin = base.historico
    ? referencia.rango.end
    : `${mes}-${String(Math.min(Number(base.rango.end.slice(8)), Number(referencia.rango.end.slice(8)))).padStart(2, '0')}`;
  return { start: referencia.rango.start, end: fin };
}
