import { SIN_DATO } from './placeholders';

export function hechosConDato<T extends readonly [string, string]>(
  hechos: readonly T[],
  noAplica: readonly string[] = [],
): T[] {
  const vacios = new Set<string>(['', SIN_DATO, ...noAplica]);
  return hechos.filter(([, valor]) => !vacios.has(valor.trim()));
}
