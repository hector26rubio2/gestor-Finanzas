import type { Movement } from '@core/modelo/view-model';
import { esEconomico, montoDeGasto } from '@core/state/economia';
import type { Rango } from '@shared/resumen-del-periodo';

export interface DiaDeGasto {
  readonly fecha: string;
  readonly gasto: number;
  readonly observaciones: number;
  readonly pico: boolean;
}

export interface DiaDeCalendario {
  readonly fecha: string;
  readonly numero: number;
  readonly dentroDelPeriodo: boolean;
  readonly datos: DiaDeGasto | undefined;
}

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MINIMO_DE_DIAS = 5;
const MULTIPLICADOR_DE_PICO = 2;

function mediana(cifras: readonly number[]): number | null {
  if (cifras.length < MINIMO_DE_DIAS) return null;
  const ordenadas = [...cifras].sort((a, b) => a - b);
  const mitad = Math.floor(ordenadas.length / 2);
  return ordenadas.length % 2 ? ordenadas[mitad] : (ordenadas[mitad - 1] + ordenadas[mitad]) / 2;
}

function normalizar(texto: string): string {
  return texto.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

export function calidadYGasto(
  movimientos: readonly Movement[],
  rango: Rango,
  sinCategoria: readonly string[],
  completo: boolean,
) {
  const sinCategoriaNormalizadas = new Set(sinCategoria.map(normalizar).concat(''));
  const economicos = movimientos.filter(
    (m) =>
      DIA.test(m.date) &&
      m.date >= rango.start &&
      m.date <= rango.end &&
      m.status === 'confirmed' &&
      esEconomico(m) &&
      Number.isFinite(m.amount),
  );
  const observados = new Map<string, { gasto: number; observaciones: number }>();
  const coincidencias = new Map<string, Set<string>>();
  let sinClasificar = 0;
  let evaluados = 0;
  for (const m of economicos) {
    const gasto = montoDeGasto(m);
    if (gasto !== 0) {
      const anterior = observados.get(m.date) ?? { gasto: 0, observaciones: 0 };
      observados.set(m.date, { gasto: anterior.gasto + gasto, observaciones: anterior.observaciones + 1 });
    }
    if (m.anulado) continue;
    evaluados++;
    if (sinCategoriaNormalizadas.has(normalizar(m.category))) sinClasificar++;
    if (!completo || !m.accountId || !m.id || !m.amount || !normalizar(m.description)) continue;
    const clave = JSON.stringify([
      m.date,
      m.accountId,
      m.kind,
      m.effect ?? null,
      m.amount,
      m.originalAmount ?? null,
      m.originalCurrency ?? null,
      normalizar(m.description),
      normalizar(m.category),
    ]);
    const ids = coincidencias.get(clave) ?? new Set<string>();
    ids.add(m.id);
    coincidencias.set(clave, ids);
  }
  const referencia = completo ? mediana([...observados.values()].filter((x) => x.gasto > 0).map((x) => x.gasto)) : null;
  const dias: DiaDeGasto[] = [...observados.entries()]
    .map(([fecha, datos]) => ({
      fecha,
      ...datos,
      pico: referencia !== null && datos.gasto >= referencia * MULTIPLICADOR_DE_PICO,
    }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  return {
    dias,
    referencia,
    picoMayor: dias.filter((x) => x.pico).sort((a, b) => b.gasto - a.gasto)[0],
    sinClasificar,
    gruposCoincidentes: completo ? [...coincidencias.values()].filter((grupo) => grupo.size > 1).length : null,
    coberturaCompleta: completo,
    movimientosEconomicos: evaluados,
  };
}

export function mesesDelCalendario(rango: Rango): string[] {
  if (!DIA.test(rango.start) || !DIA.test(rango.end) || rango.start > rango.end) return [];
  const [anio, mes] = rango.start.slice(0, 7).split('-').map(Number);
  const inicio = new Date(Date.UTC(anio, mes - 1, 1));
  const meses: string[] = [];
  while (inicio.toISOString().slice(0, 7) <= rango.end.slice(0, 7)) {
    const clave = inicio.toISOString().slice(0, 7);
    if (clave > rango.end.slice(0, 7)) break;
    meses.push(clave);
    inicio.setUTCMonth(inicio.getUTCMonth() + 1);
  }
  return meses;
}

export function calendarioDeGasto(mes: string, rango: Rango, dias: readonly DiaDeGasto[]): (DiaDeCalendario | null)[] {
  if (!MES.test(mes)) return [];
  const [anio, nro] = mes.split('-').map(Number);
  const semanaInicial = (new Date(Date.UTC(anio, nro - 1, 1)).getUTCDay() + 6) % 7;
  const cantidad = new Date(Date.UTC(anio, nro, 0)).getUTCDate();
  const porFecha = new Map(dias.map((dia) => [dia.fecha, dia]));
  const celdas: (DiaDeCalendario | null)[] = Array.from({ length: semanaInicial }, () => null);
  for (let numero = 1; numero <= cantidad; numero++) {
    const fecha = mes + '-' + String(numero).padStart(2, '0');
    celdas.push({
      fecha,
      numero,
      dentroDelPeriodo: fecha >= rango.start && fecha <= rango.end,
      datos: porFecha.get(fecha),
    });
  }
  while (celdas.length % 7) celdas.push(null);
  return celdas;
}
