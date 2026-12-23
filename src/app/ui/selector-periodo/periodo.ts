import { addDaysToIso, addMonthsToIso, monthRange, semanaIsoDe } from '@core/utils/dates';

export type Scale = 'day' | 'week' | 'month' | 'year';

export type Granularidad = 'dia' | 'semana' | 'mes' | 'anio' | 'rango';

export interface SeleccionDePeriodo {
  granularidad: Granularidad;
  desde: string;
  hasta: string;
}

export type GranularidadSimple = Exclude<Granularidad, 'rango'>;

const MS_POR_DIA = 86_400_000;

function aUtc(iso: string): number {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_POR_DIA);
}

function diaDeSemanaDesdeLunes(iso: string): number {
  return (new Date(aUtc(iso)).getUTCDay() + 6) % 7;
}

export function seleccionDeAncla(ancla: string, granularidad: GranularidadSimple): SeleccionDePeriodo {
  if (granularidad === 'dia') return { granularidad, desde: ancla, hasta: ancla };
  if (granularidad === 'semana') {
    const desde = addDaysToIso(ancla, -diaDeSemanaDesdeLunes(ancla));
    return { granularidad, desde, hasta: addDaysToIso(desde, 6) };
  }
  if (granularidad === 'mes') {
    const rango = monthRange(ancla.slice(0, 7));
    return { granularidad, desde: rango.start, hasta: rango.end };
  }
  const rango = monthRange(ancla.slice(0, 4));
  return { granularidad, desde: rango.start, hasta: rango.end };
}

/** Semanas completas de lunes a domingo que tocan el mes, también en sus bordes. */
export function semanasDelMes(mes: string): SeleccionDePeriodo[] {
  const { start, end } = monthRange(mes);
  const semanas: SeleccionDePeriodo[] = [];
  for (let semana = seleccionDeAncla(start, 'semana'); semana.desde <= end; semana = desplazarSeleccion(semana, 1)) {
    semanas.push(semana);
  }
  return semanas;
}

function mayusculaInicial(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase() + texto.slice(1);
}

function formato(locale: string, opciones: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, { ...opciones, timeZone: 'UTC' });
}

function fecha(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

function sinLiterales(partes: Intl.DateTimeFormatPart[]): string {
  return partes
    .map((parte) => (parte.type === 'literal' ? ' ' : parte.value))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function diaCorto(locale: string, iso: string, conAnio: boolean): string {
  const opciones: Intl.DateTimeFormatOptions = conAnio
    ? { day: 'numeric', month: 'short', year: 'numeric' }
    : { day: 'numeric', month: 'short' };
  return sinLiterales(formato(locale, opciones).formatToParts(fecha(iso)));
}

function rangoCorto(locale: string, desde: string, hasta: string): string {
  const conAnio = desde.slice(0, 4) !== hasta.slice(0, 4);
  return `${diaCorto(locale, desde, conAnio)} – ${diaCorto(locale, hasta, conAnio)}`;
}

export function textoDelPeriodo(
  seleccion: SeleccionDePeriodo,
  locale: string,
  etiquetaDeSemana: (numero: number) => string,
): string {
  const { granularidad, desde, hasta } = seleccion;
  if (granularidad === 'anio') return desde.slice(0, 4);
  if (granularidad === 'semana') return etiquetaDeSemana(semanaIsoDe(new Date(aUtc(desde))).semana);
  if (granularidad === 'mes') {
    const partes = formato(locale, { month: 'short', year: 'numeric' }).formatToParts(fecha(desde));
    return mayusculaInicial(sinLiterales(partes));
  }
  if (granularidad === 'dia' || desde === hasta) return diaCorto(locale, desde, true);
  return rangoCorto(locale, desde, hasta);
}

export function desplazarSeleccion(seleccion: SeleccionDePeriodo, pasos: number): SeleccionDePeriodo {
  const { granularidad, desde, hasta } = seleccion;
  if (granularidad === 'dia') return seleccionDeAncla(addDaysToIso(desde, pasos), 'dia');
  if (granularidad === 'semana') return seleccionDeAncla(addDaysToIso(desde, pasos * 7), 'semana');
  if (granularidad === 'mes') return seleccionDeAncla(addMonthsToIso(desde, pasos), 'mes');
  if (granularidad === 'anio') return seleccionDeAncla(addMonthsToIso(desde, pasos * 12), 'anio');
  const longitud = diasEntre(desde, hasta) + 1;
  return {
    granularidad,
    desde: addDaysToIso(desde, pasos * longitud),
    hasta: addDaysToIso(hasta, pasos * longitud),
  };
}

const ESCALA_DEL_TABLERO: Record<GranularidadSimple, Scale> = {
  dia: 'day',
  semana: 'week',
  mes: 'month',
  anio: 'year',
};

const GRANULARIDAD_DE_LA_ESCALA: Record<Scale, GranularidadSimple> = {
  day: 'dia',
  week: 'semana',
  month: 'mes',
  year: 'anio',
};

export function aEscalaDelTablero(seleccion: SeleccionDePeriodo): { scale: Scale; anchor: string } | null {
  if (seleccion.granularidad === 'rango') return null;
  return { scale: ESCALA_DEL_TABLERO[seleccion.granularidad], anchor: seleccion.desde };
}

export function deEscalaDelTablero(scale: Scale, ancla: string): SeleccionDePeriodo {
  return seleccionDeAncla(ancla, GRANULARIDAD_DE_LA_ESCALA[scale]);
}

export function aPeriodoDeMovimientos(seleccion: SeleccionDePeriodo): string {
  if (seleccion.granularidad === 'mes') return seleccion.desde.slice(0, 7);
  if (seleccion.granularidad === 'anio') return seleccion.desde.slice(0, 4);
  return `${seleccion.desde}..${seleccion.hasta}`;
}

function seleccionDeRango(desde: string, hasta: string): SeleccionDePeriodo {
  if (desde === hasta) return { granularidad: 'dia', desde, hasta };
  const semana = seleccionDeAncla(desde, 'semana');
  if (semana.desde === desde && semana.hasta === hasta) return semana;
  return { granularidad: 'rango', desde, hasta };
}

export function deMovimientos(periodo: string, hoy: string): SeleccionDePeriodo {
  if (periodo === 'all') return { granularidad: 'rango', desde: addMonthsToIso(hoy, -12), hasta: hoy };
  const [desde, hasta] = periodo.split('..');
  if (hasta) return seleccionDeRango(desde, hasta);
  if (periodo.length === 4) return seleccionDeAncla(`${periodo}-01-01`, 'anio');
  return seleccionDeAncla(`${periodo}-01`, 'mes');
}

export function textoDetalladoDelPeriodo(
  seleccion: SeleccionDePeriodo,
  locale: string,
  etiquetaSemana: (numero: number) => string,
): string {
  if (seleccion.granularidad === 'mes') {
    const mes = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(seleccion.desde + 'T00:00:00Z'),
    );
    return mes.charAt(0).toLocaleUpperCase(locale) + mes.slice(1);
  }
  const etiqueta = textoDelPeriodo(seleccion, locale, etiquetaSemana);
  if (seleccion.granularidad !== 'semana') return etiqueta;
  const rango = textoDelPeriodo({ ...seleccion, granularidad: 'rango' }, locale, () => '');
  return etiqueta + ' · ' + rango;
}
