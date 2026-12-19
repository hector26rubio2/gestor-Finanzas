import type { Movement } from '@core/state';
import { esGasto, montoDeGasto } from '@core/state/economia';
import type { MesDeLiquidez, PartidaDeLiquidez } from './liquidez-del-plan';

export interface CategoriaDelPlan {
  readonly id: string;
  readonly nombre: string;
}

export function evolucionDeCategorias(
  categorias: readonly CategoriaDelPlan[],
  movimientos: readonly Movement[],
  mesesProyectados: readonly Pick<MesDeLiquidez, 'id' | 'partidas'>[],
  hoy: string,
) {
  const mesActual = hoy.slice(0, 7);
  const idsPorNombre = new Map(categorias.map(({ id, nombre }) => [nombre, id]));
  const registrados = new Map<string, Map<string, number>>();
  const meses = new Set<string>();
  for (const movimiento of movimientos) {
    if (
      movimiento.date > hoy ||
      movimiento.status !== 'confirmed' ||
      movimiento.anulado ||
      movimiento.inversionId ||
      movimiento.loanRole ||
      movimiento.obligationId ||
      !esGasto(movimiento) ||
      !Number.isFinite(movimiento.amount)
    )
      continue;
    const categoria = idsPorNombre.get(movimiento.category);
    if (!categoria) continue;
    const mes = movimiento.date.slice(0, 7);
    const totales = registrados.get(mes) ?? new Map<string, number>();
    totales.set(categoria, (totales.get(categoria) ?? 0) + montoDeGasto(movimiento));
    registrados.set(mes, totales);
    meses.add(mes);
  }

  const proyectados = new Map<string, Map<string, number>>();
  for (const mes of mesesProyectados) {
    if (mes.id < mesActual) continue;
    meses.add(mes.id);
    const totales = new Map<string, number>();
    for (const partida of mes.partidas) {
      if (partida.monto >= 0 || !Number.isFinite(partida.monto)) continue;
      const categoria = categoriaDePartida(partida, idsPorNombre);
      if (!categoria) continue;
      totales.set(categoria, (totales.get(categoria) ?? 0) - partida.monto);
    }
    proyectados.set(mes.id, totales);
  }

  const eje = [...meses].sort();
  return {
    meses: eje,
    categorias: categorias.map((categoria) => ({
      ...categoria,
      puntos: eje.map((mes) => {
        const registrado = registrados.get(mes)?.get(categoria.id) ?? null;
        const restante = proyectados.get(mes);
        return {
          registrado: registrado === null ? null : redondear(registrado),
          proyectado:
            restante === undefined
              ? null
              : redondear((restante.get(categoria.id) ?? 0) + (mes === mesActual ? (registrado ?? 0) : 0)),
        };
      }),
    })),
  };
}

const redondear = (monto: number): number => Math.round(monto * 100) / 100;

function categoriaDePartida(
  partida: PartidaDeLiquidez & { readonly categoria?: string },
  idsPorNombre: ReadonlyMap<string, string>,
): string | undefined {
  switch (partida.origen) {
    case 'presupuesto':
      return partida.id.startsWith('presupuesto:') ? partida.id.slice('presupuesto:'.length) : undefined;
    case 'recurrente':
      return partida.categoria === undefined ? undefined : idsPorNombre.get(partida.categoria);
    default:
      return undefined;
  }
}
