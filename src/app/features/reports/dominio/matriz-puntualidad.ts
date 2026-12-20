export type BandaDePuntualidad = 'aTiempo' | 'hasta7' | 'hasta30' | 'masDe30' | 'pendiente' | 'sinEvidencia';
export const BANDAS_DE_PUNTUALIDAD: readonly BandaDePuntualidad[] = [
  'aTiempo',
  'hasta7',
  'hasta30',
  'masDe30',
  'pendiente',
  'sinEvidencia',
];

export interface EventoDePuntualidad {
  readonly id: string;
  readonly grupoId: string;
  readonly grupo: string;
  readonly esperado: string | null;
  readonly efectivo: string | null;
  readonly registrado: string | null;
  readonly dias: number | null;
  readonly estado: 'medido' | 'pendiente' | 'sinEvidencia' | 'futuro';
  readonly pendiente?: number | null;
  readonly moneda?: string | null;
}

export function bandaDeEvento(evento: EventoDePuntualidad): BandaDePuntualidad | null {
  if (evento.estado === 'futuro') return null;
  if (evento.estado === 'pendiente') return 'pendiente';
  if (evento.estado === 'sinEvidencia' || evento.dias === null || !Number.isFinite(evento.dias)) return 'sinEvidencia';
  if (evento.dias <= 0) return 'aTiempo';
  if (evento.dias <= 7) return 'hasta7';
  if (evento.dias <= 30) return 'hasta30';
  return 'masDe30';
}

export function agruparPuntualidad(eventos: readonly EventoDePuntualidad[]) {
  const grupos = new Map<
    string,
    { id: string; nombre: string; bandas: Record<BandaDePuntualidad, EventoDePuntualidad[]> }
  >();
  for (const evento of eventos) {
    const banda = bandaDeEvento(evento);
    if (!banda) continue;
    const grupo = grupos.get(evento.grupoId) ?? {
      id: evento.grupoId,
      nombre: evento.grupo,
      bandas: { aTiempo: [], hasta7: [], hasta30: [], masDe30: [], pendiente: [], sinEvidencia: [] },
    };
    grupo.bandas[banda].push(evento);
    grupos.set(evento.grupoId, grupo);
  }
  return [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre) || a.id.localeCompare(b.id));
}
