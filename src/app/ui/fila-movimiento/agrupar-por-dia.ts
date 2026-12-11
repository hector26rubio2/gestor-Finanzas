export interface GrupoDeDia<T> {
  fecha: string;
  etiqueta: string;
  items: T[];
}

export interface TextosDeDia {
  hoy: string;
  ayer: string;
}

function diaAnterior(fecha: string): string {
  const base = new Date(`${fecha}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() - 1);
  return base.toISOString().slice(0, 10);
}

function fechaLarga(fecha: string, hoy: string, idioma: string): string {
  const conAnio = fecha.slice(0, 4) !== hoy.slice(0, 4);
  return new Intl.DateTimeFormat(idioma, {
    day: 'numeric',
    month: 'long',
    ...(conAnio ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  }).format(new Date(`${fecha}T12:00:00Z`));
}

export function etiquetaDeDia(fecha: string, hoy: string, idioma: string, textos: TextosDeDia): string {
  const larga = fechaLarga(fecha, hoy, idioma);
  if (fecha === hoy) return `${textos.hoy} · ${larga}`;
  if (fecha === diaAnterior(hoy)) return `${textos.ayer} · ${larga}`;
  return larga;
}

export function agruparPorDia<T extends { date: string }>(
  items: readonly T[],
  hoy: string,
  idioma: string,
  textos: TextosDeDia,
): GrupoDeDia<T>[] {
  const grupos = new Map<string, GrupoDeDia<T>>();
  for (const item of items) {
    const grupo = grupos.get(item.date) ?? {
      fecha: item.date,
      etiqueta: etiquetaDeDia(item.date, hoy, idioma, textos),
      items: [],
    };
    grupo.items.push(item);
    grupos.set(item.date, grupo);
  }
  return [...grupos.values()];
}
