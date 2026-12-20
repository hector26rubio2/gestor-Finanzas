import { esEconomico, montoDeGasto, montoDeIngreso, type Movement } from '@core/state';
import { sumAmounts } from '@core/utils';
import type { ChartOption } from '@ui/chart';

export interface CifrasDelPdf {
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
}

export interface PeriodoComparativoDelPdf {
  readonly inicio: string;
  readonly fin: string;
  readonly cifras: CifrasDelPdf;
}

export function cifrasDelPdf(movimientos: readonly Movement[]): CifrasDelPdf {
  const confirmados = movimientos.filter((m) => m.status === 'confirmed' && esEconomico(m));
  const ingresos = sumAmounts(confirmados.map(montoDeIngreso));
  const gastos = sumAmounts(confirmados.map(montoDeGasto));
  return { ingresos, gastos, neto: sumAmounts([ingresos, -gastos]) };
}

export function mayorCategoriaDelPdf(movimientos: readonly Movement[], sinCategoria: string) {
  const grupos = new Map<string, number[]>();
  for (const m of movimientos) {
    if (m.status !== 'confirmed' || !esEconomico(m)) continue;
    const monto = montoDeGasto(m);
    if (!monto) continue;
    const clave = m.category || sinCategoria;
    const importes = grupos.get(clave) ?? [];
    importes.push(monto);
    grupos.set(clave, importes);
  }
  return [...grupos]
    .map(([nombre, valores]) => ({ nombre, valor: sumAmounts(valores) }))
    .filter(({ valor }) => valor > 0)
    .sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre))[0];
}

export function valorDestacadoDelPdf(opcion: ChartOption): { nombre: string; valor: string } | undefined {
  const tabla = opcion.tablaAlternativa;
  if (!tabla) return;
  let mayor: (typeof tabla.filas)[number] | undefined;
  for (const fila of tabla.filas) {
    if (Number.isFinite(fila.valor) && (!mayor || Math.abs(fila.valor) > Math.abs(mayor.valor))) mayor = fila;
  }
  if (!mayor || mayor.valor === 0) return;
  return {
    nombre: 'nombre' in mayor ? mayor.nombre : mayor.origen + ' / ' + mayor.destino,
    valor: tabla.formato(mayor.valor),
  };
}
