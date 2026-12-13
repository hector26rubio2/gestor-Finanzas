export type TeclaDeLista = 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

export type SeccionDeFiltros = 'todas' | 'periodo' | 'tipo' | 'cuenta' | 'categoria';

export function seccionVisible(
  pedida: SeccionDeFiltros,
  seccion: Exclude<SeccionDeFiltros, 'todas'>,
  conPeriodoYTipo: boolean,
): boolean {
  const permitida = seccion === 'periodo' || seccion === 'tipo' ? conPeriodoYTipo : true;
  return permitida && (pedida === 'todas' || pedida === seccion);
}

export interface OpcionMarcable {
  readonly value: string;
  readonly label: string;
  readonly marcada: boolean;
}

export function idVigente(ids: readonly string[], actual: string | null): string | null {
  return actual !== null && ids.includes(actual) ? actual : null;
}

export function idDespuesDeTecla(ids: readonly string[], actual: string | null, tecla: TeclaDeLista): string | null {
  if (!ids.length) return null;
  const indice = actual === null ? -1 : ids.indexOf(actual);
  if (tecla === 'Home') return ids[0];
  if (tecla === 'End') return ids[ids.length - 1];
  if (indice === -1) return tecla === 'ArrowDown' ? ids[0] : ids[ids.length - 1];
  const destino = tecla === 'ArrowDown' ? indice + 1 : indice - 1;
  return ids[Math.min(ids.length - 1, Math.max(0, destino))];
}

export function marcarOpciones(
  opciones: readonly { value: string; label: string }[],
  activa: string,
): OpcionMarcable[] {
  return opciones.map((opcion) => ({ ...opcion, marcada: opcion.value === activa }));
}
