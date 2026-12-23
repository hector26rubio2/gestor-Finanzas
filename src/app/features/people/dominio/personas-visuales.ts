import type { Person } from '@core/state';
import type { TonoDeEstado } from '@ui/chips';
import type { Comportamiento } from './deudas';

export type VistaDePersonas = 'personas' | 'entidades' | 'me-deben' | 'debo' | 'archivadas';

export function personasDeVista(personas: readonly Person[], vista: VistaDePersonas): readonly Person[] {
  if (vista === 'archivadas') return personas.filter((p) => p.isActive === false);
  if (vista === 'me-deben')
    return personas.filter((persona) => persona.owed > 0 || persona.otherCurrencies?.some((saldo) => saldo.owed > 0));
  if (vista === 'debo')
    return personas.filter((persona) => persona.owing > 0 || persona.otherCurrencies?.some((saldo) => saldo.owing > 0));
  return personas.filter((p) => p.isActive !== false && (p.kind === 'institution') === (vista === 'entidades'));
}

export function saldoPrincipal(persona: Person, vista: VistaDePersonas): { tipo: 'owed' | 'owing'; valor: number } {
  if (vista === 'me-deben') return { tipo: 'owed', valor: persona.owed };
  if (vista === 'debo') return { tipo: 'owing', valor: persona.owing };
  return persona.owed >= persona.owing
    ? { tipo: 'owed', valor: persona.owed }
    : { tipo: 'owing', valor: persona.owing };
}

export function subtituloDeSaldo(persona: Person, vista: VistaDePersonas): 'owed' | 'owing' | 'alDia' {
  const saldo = saldoPrincipal(persona, vista);
  return saldo.valor === 0 ? 'alDia' : saldo.tipo;
}

const TONO_POR_ESTADO: Readonly<Record<Comportamiento['estado'], TonoDeEstado>> = {
  atrasado: 'peligro',
  alDia: 'exito',
  sinPlazo: 'aviso',
  sinDeudas: 'neutro',
};

export function tonoDeComportamiento(estado: Comportamiento['estado']): TonoDeEstado {
  return TONO_POR_ESTADO[estado];
}
