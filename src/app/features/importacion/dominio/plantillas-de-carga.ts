import type { Campo, Fila } from '../borrador';

export function contenidoDePlantilla(
  formato: 'csv' | 'json',
  coleccion: string,
  campos: Record<string, Campo>,
  requeridos: readonly string[],
): string {
  if (formato === 'csv') return Object.keys(campos).join(';') + '\r\n';
  const fila: Fila = {};
  for (const [clave, campo] of Object.entries(campos)) {
    if (requeridos.includes(clave) || clave === 'ref') fila[clave] = valorDeEjemplo(clave, campo);
  }
  return enJson({ schemaVersion: 1, [coleccion]: [fila] });
}

export function contenidoDeLoteVacio(tipos: readonly string[]): string {
  return enJson({ schemaVersion: 1, ...Object.fromEntries(tipos.map((tipo) => [tipo, []])) });
}

const enJson = (lote: Fila) => JSON.stringify(lote, null, 2) + '\n';

function valorDeEjemplo(clave: string, campo: Campo) {
  if (campo.enum?.[0] !== undefined) return campo.enum[0];
  if (campo.type === 'integer' || campo.type === 'number') return 0;
  if (campo.type === 'boolean') return false;
  if (campo.type === 'array') return [];
  if (campo['x-ref']) return 'referencia-a-reemplazar';
  if (campo.format === 'date') return '2000-01-01';
  return clave === 'ref' ? 'mi-registro-01' : '';
}
