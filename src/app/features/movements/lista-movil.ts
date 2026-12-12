import { Movement, esGasto, esIngreso } from '@core/state';

export type TipoFiltrado = 'todos' | 'ingreso' | 'gasto';

export type PeriodoRapidoId = 'mes' | 'anterior' | 'anio' | 'todo';

export interface PeriodoRapido {
  id: PeriodoRapidoId;
  periodo: string;
}

export interface CategoriaDeGasto {
  category: string;
  amount: number;
  percent: number;
}

function mesAnterior(hoy: string): string {
  const anio = Number(hoy.slice(0, 4));
  const mes = Number(hoy.slice(5, 7));
  const base = new Date(Date.UTC(anio, mes - 2, 1));
  return base.toISOString().slice(0, 7);
}

export function periodosRapidos(hoy: string): PeriodoRapido[] {
  return [
    { id: 'mes', periodo: hoy.slice(0, 7) },
    { id: 'anterior', periodo: mesAnterior(hoy) },
    { id: 'anio', periodo: hoy.slice(0, 4) },
    { id: 'todo', periodo: 'all' },
  ];
}

export function categoriasFrecuentes(movimientos: readonly Movement[], limite: number): string[] {
  const cuentas = new Map<string, number>();
  for (const movimiento of movimientos) {
    if (!movimiento.category) continue;
    cuentas.set(movimiento.category, (cuentas.get(movimiento.category) ?? 0) + 1);
  }
  return [...cuentas.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([categoria]) => categoria);
}

export function filtrarPorCategoria<T extends { raw: Pick<Movement, 'category'> }>(
  filas: readonly T[],
  categoria: string | null,
): T[] {
  return categoria ? filas.filter((fila) => fila.raw.category === categoria) : [...filas];
}

export function principalesCategoriasDeGasto(movimientos: readonly Movement[], limite: number): CategoriaDeGasto[] {
  const totales = new Map<string, number>();
  for (const movimiento of movimientos) {
    if (!esGasto(movimiento)) continue;
    totales.set(movimiento.category, (totales.get(movimiento.category) ?? 0) + Math.abs(movimiento.amount));
  }
  const suma = [...totales.values()].reduce((acumulado, valor) => acumulado + valor, 0);
  return [...totales.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([category, amount]) => ({ category, amount, percent: suma ? Math.round((amount / suma) * 100) : 0 }));
}

export function filtrarPorTexto<T extends { description: string; category: string; account: string }>(
  filas: readonly T[],
  texto: string,
): T[] {
  const aguja = texto.trim().toLocaleLowerCase();
  if (!aguja) return [...filas];
  return filas.filter((fila) =>
    [fila.description, fila.category, fila.account].some((campo) => campo.toLocaleLowerCase().includes(aguja)),
  );
}

export function filtrarPorTipo<T extends { raw: Movement }>(filas: readonly T[], tipo: TipoFiltrado): T[] {
  if (tipo === 'todos') return [...filas];
  const coincide = tipo === 'gasto' ? esGasto : esIngreso;
  return filas.filter((fila) => coincide(fila.raw));
}

const UMBRAL_DE_CIFRA_COMPACTA = 1_000_000;

export function cifraDelResumen(
  valor: number,
  completa: (valor: number) => string,
  compacta: (valor: number) => string,
): string {
  return Math.abs(valor) >= UMBRAL_DE_CIFRA_COMPACTA ? compacta(valor) : completa(valor);
}
