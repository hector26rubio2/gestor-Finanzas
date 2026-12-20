import type { Movement } from '@core/state';
import {
  etiquetaDeDimension,
  valorDeMedida,
  type ContextoDeDatos,
  type Dimension,
  type Measure,
} from '@shared/graficas';
import type { Rango } from '@shared/historia';
import { variacionDeReporte } from '../../dominio/comparacion-de-periodos';

const DIA = 86_400_000;
const isodia = (n: number) => new Date(n).toISOString().slice(0, 10);
function fechaDia(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return Number.NaN;
  const n = Date.parse(fecha + 'T00:00:00Z');
  return Number.isFinite(n) && isodia(n) === fecha ? n : Number.NaN;
}

export function referenciaEquivalente(actual: Rango, desde?: string): Rango | null {
  const inicio = fechaDia(actual.start);
  const fin = fechaDia(actual.end);
  const distancia = fin - inicio;
  if (!Number.isFinite(distancia) || distancia < 0) return null;
  const iniRef = desde === undefined ? inicio - distancia - DIA : fechaDia(desde);
  const finRef = iniRef + distancia;
  if (!Number.isFinite(finRef) || finRef >= inicio || iniRef < fechaDia('0001-01-01')) return null;
  return { start: isodia(iniRef), end: isodia(finRef) };
}

type Eleccion = { medida: Measure; dimension: Dimension | ''; secundaria: Dimension | '' };
type PeriodoConMovimientos = { rango: Rango; movs: readonly Movement[] };

export function compararMovimientosDelExplorador(
  actual: PeriodoConMovimientos,
  anterior: PeriodoConMovimientos,
  eleccion: Eleccion,
  contexto: ContextoDeDatos,
) {
  const libre = (p: PeriodoConMovimientos) => p.movs.filter((m) => m.date >= p.rango.start && m.date <= p.rango.end);
  const presentes = libre(actual);
  const previos = libre(anterior);
  const aditiva = ['income', 'expense', 'net', 'count', 'amount'].includes(eleccion.medida);
  const medir = (filas: readonly Movement[]) =>
    filas.length || aditiva ? valorDeMedida(filas, eleccion.medida) : null;
  const comparar = (actual: number | null, anterior: number | null) =>
    actual === null || anterior === null
      ? { actual, anterior, diferencia: null, porcentaje: null }
      : variacionDeReporte(actual, anterior);
  const total = comparar(medir(presentes), medir(previos));
  if (!eleccion.dimension) return { total, filas: [] };

  const dimensiones = [eleccion.dimension];
  if (eleccion.secundaria && eleccion.secundaria !== eleccion.dimension) dimensiones.push(eleccion.secundaria);
  const agrupar = (movs: readonly Movement[], rango: Rango) => {
    const mapa = new Map<string, { etiqueta: string; valores: Movement[] }>();
    for (const m of movs) {
      const partes = dimensiones.map((dim) => {
        if (dim !== 'date') return etiquetaDeDimension(m, dim, contexto);
        // Alinea los días por su posición en los dos intervalos, no por un nombre de mes.
        const desplazamiento = fechaDia(m.date) - fechaDia(rango.start);
        return {
          key: String(desplazamiento),
          label:
            isodia(fechaDia(actual.rango.start) + desplazamiento) +
            ' / ' +
            isodia(fechaDia(anterior.rango.start) + desplazamiento),
        };
      });
      const clave = JSON.stringify(partes.map((p) => p.key));
      const fila = mapa.get(clave) ?? { etiqueta: partes.map((p) => p.label).join(' · '), valores: [] };
      fila.valores.push(m);
      mapa.set(clave, fila);
    }
    return mapa;
  };
  const gruposActuales = agrupar(presentes, actual.rango);
  const gruposAnteriores = agrupar(previos, anterior.rango);
  const claves = new Set([...gruposActuales.keys(), ...gruposAnteriores.keys()]);
  const filas = [...claves].map((clave) => {
    const p = gruposActuales.get(clave);
    const a = gruposAnteriores.get(clave);
    return {
      clave,
      etiqueta: p?.etiqueta ?? a?.etiqueta ?? '',
      ...comparar(medir(p?.valores ?? []), medir(a?.valores ?? [])),
    };
  });
  return {
    total,
    filas: filas.sort(
      (a, b) =>
        Math.abs(b.diferencia ?? 0) - Math.abs(a.diferencia ?? 0) ||
        a.etiqueta.localeCompare(b.etiqueta, contexto.locale),
    ),
  };
}
