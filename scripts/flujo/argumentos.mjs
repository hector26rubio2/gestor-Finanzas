export class ErrorDeUso extends Error {}

export const USO = "Uso: node scripts/verificar-flujo.mjs <flujo.json> | --flujo '<json>'";

export function parsearArgumentos(argumentos) {
  const resto = argumentos[0] === '--' ? argumentos.slice(1) : argumentos;
  if (resto[0] === '--flujo' && resto.length === 2) return { texto: resto[1] };
  if (resto.length === 1 && !resto[0].startsWith('--')) return { archivo: resto[0] };
  throw new ErrorDeUso(USO);
}
