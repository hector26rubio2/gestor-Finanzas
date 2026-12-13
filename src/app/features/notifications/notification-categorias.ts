import { type TipoDeAviso, tipoDeAviso } from './notification-presentation';

export type CategoriaDeAviso = TipoDeAviso | 'all';

export interface ConteoDeCategoria {
  readonly tipo: TipoDeAviso;
  readonly total: number;
}

const ORDEN: readonly TipoDeAviso[] = ['vencimiento', 'deuda', 'presupuesto', 'sistema', 'general'];

export function contarPorCategoria(avisos: readonly { kind: string }[]): ConteoDeCategoria[] {
  const conteo = new Map<TipoDeAviso, number>();
  for (const aviso of avisos) {
    const tipo = tipoDeAviso(aviso.kind);
    conteo.set(tipo, (conteo.get(tipo) ?? 0) + 1);
  }
  return ORDEN.filter((tipo) => conteo.has(tipo)).map((tipo) => ({ tipo, total: conteo.get(tipo) ?? 0 }));
}

export function filtrarPorCategoria<T extends { kind: string }>(
  avisos: readonly T[],
  categoria: CategoriaDeAviso,
): T[] {
  return categoria === 'all' ? [...avisos] : avisos.filter((aviso) => tipoDeAviso(aviso.kind) === categoria);
}
