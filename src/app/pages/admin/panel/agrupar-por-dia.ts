export interface GrupoPorDia<T> {
  readonly clave: string;
  readonly relativo: 'today' | 'yesterday' | null;
  readonly fechaIso: string;
  readonly elementos: T[];
}

const DIA_MS = 86_400_000;

function inicioDelDia(fecha: Date): number {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
}

export function agruparPorDia<T extends { createdAt: string }>(elementos: readonly T[], ahora: Date): GrupoPorDia<T>[] {
  const grupos = new Map<number, GrupoPorDia<T>>();
  for (const elemento of elementos) {
    const inicio = inicioDelDia(new Date(elemento.createdAt));
    const existente = grupos.get(inicio);
    if (existente) {
      existente.elementos.push(elemento);
      continue;
    }
    const dias = Math.round((inicioDelDia(ahora) - inicio) / DIA_MS);
    grupos.set(inicio, {
      clave: String(inicio),
      relativo: dias <= 0 ? 'today' : dias === 1 ? 'yesterday' : null,
      fechaIso: elemento.createdAt,
      elementos: [elemento],
    });
  }
  return [...grupos.values()];
}
