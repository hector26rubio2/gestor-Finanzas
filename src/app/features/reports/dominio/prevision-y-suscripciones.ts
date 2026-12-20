import type { Movement } from '@core/state';
import { esGasto, montoDeGasto } from '@core/state/economia';
import type { Rango } from '@shared/historia';

const MILISEGUNDOS_POR_DIA = 86_400_000;
const PRIMER_DIA_CON_ESTIMACION = 7;
const DIAS_MINIMOS_CON_GASTO = 3;

export type PrevisionDeGasto =
  | { estado: 'partial' | 'currentMonthOnly' | 'insufficient' | 'closed' }
  | { estado: 'lista'; registrado: number; estimado: number; transcurridos: number; diasDelMes: number };

function fechaValida(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const fecha = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(fecha.valueOf()) && fecha.toISOString().slice(0, 10) === iso ? fecha : null;
}

function gastosRegistrados(movimientos: readonly Movement[], rango: Rango): Movement[] {
  return movimientos.filter(
    (m) =>
      m.status === 'confirmed' &&
      m.date >= rango.start &&
      m.date <= rango.end &&
      !!fechaValida(m.date) &&
      esGasto(m) &&
      Number.isFinite(m.amount),
  );
}

export function pronosticarGasto(
  movimientos: readonly Movement[],
  rango: Rango,
  hoy: string,
  coberturaCompleta: boolean,
): PrevisionDeGasto {
  const fecha = fechaValida(hoy);
  if (!fecha || rango.start !== hoy.slice(0, 7) + '-01' || rango.end !== hoy) {
    return { estado: 'currentMonthOnly' };
  }
  if (!coberturaCompleta) return { estado: 'partial' };
  const transcurridos = fecha.getUTCDate();
  const fin = new Date(fecha);
  fin.setUTCMonth(fecha.getUTCMonth() + 1, 0);
  const diasDelMes = fin.getUTCDate();
  if (transcurridos === diasDelMes) return { estado: 'closed' };

  const gastos = gastosRegistrados(movimientos, rango);
  const diasConGasto = new Set(gastos.filter((m) => !m.anulado && montoDeGasto(m) > 0).map((m) => m.date));
  const registrado = gastos.reduce((total, m) => total + montoDeGasto(m), 0);
  if (transcurridos < PRIMER_DIA_CON_ESTIMACION || diasConGasto.size < DIAS_MINIMOS_CON_GASTO || registrado <= 0) {
    return { estado: 'insufficient' };
  }
  const estimado = (registrado / transcurridos) * diasDelMes;
  return { estado: 'lista', registrado, estimado, transcurridos, diasDelMes };
}

export interface EvidenciaDeRecurrencia {
  readonly clave: string;
  readonly descripcion: string;
  readonly observaciones: number;
  readonly ultimaFecha: string;
  readonly ultimoMovimientoId: string;
}

export interface SuscripcionesDelPeriodo {
  readonly confirmadas: readonly EvidenciaDeRecurrencia[];
  readonly candidatas: readonly EvidenciaDeRecurrencia[];
}

function normalizarDescripcion(descripcion: string): string {
  return descripcion.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ');
}

function ordinalMes(iso: string): number {
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
}

function habitual(movimientos: readonly Movement[]): boolean {
  if (movimientos.length < 3) return false;
  const importes = movimientos.map((m) =>
    m.originalAmount === undefined && !m.originalCurrency ? montoDeGasto(m) : Math.abs(m.originalAmount ?? NaN),
  );
  if (importes.some((importe) => !(importe > 0) || !Number.isFinite(importe))) return false;
  if (Math.max(...importes) > Math.min(...importes) * 1.15 + 1e-8) return false;
  return movimientos.every((m, indice) => {
    if (indice === 0) return true;
    const anterior = movimientos[indice - 1].date;
    const dias = (Date.parse(m.date) - Date.parse(anterior)) / MILISEGUNDOS_POR_DIA;
    return dias >= 25 && dias <= 36 && ordinalMes(m.date) === ordinalMes(anterior) + 1;
  });
}

function evidencia(clave: string, movimientos: readonly Movement[]): EvidenciaDeRecurrencia {
  const ultimo = movimientos[movimientos.length - 1];
  return {
    clave,
    descripcion: ultimo.description.trim(),
    observaciones: movimientos.length,
    ultimaFecha: ultimo.date,
    ultimoMovimientoId: ultimo.id,
  };
}

interface OpcionesDeSuscripciones {
  readonly descripcionGenerica?: string;
  readonly categoriaDe?: (movimiento: Movement) => string;
}

export function detectarSuscripciones(
  movimientos: readonly Movement[],
  rango: Rango,
  opciones: OpcionesDeSuscripciones = {},
): SuscripcionesDelPeriodo {
  const descripcionGenerica = normalizarDescripcion(opciones.descripcionGenerica ?? '');
  const vinculadas = new Map<string, Movement[]>();
  const sinVinculo = new Map<string, Movement[]>();
  for (const m of gastosRegistrados(movimientos, rango).sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.hora ?? '').localeCompare(b.hora ?? '') ||
      (a.registradoEl ?? '').localeCompare(b.registradoEl ?? '') ||
      a.id.localeCompare(b.id),
  )) {
    if (m.anulado || montoDeGasto(m) <= 0) continue;
    const descripcion = normalizarDescripcion(m.description);
    const id = m.recurrenceId?.trim();
    if (!id && (!descripcion || descripcion === descripcionGenerica || !m.accountId.trim())) continue;
    const grupo = id ? vinculadas : sinVinculo;
    const clave =
      id ||
      JSON.stringify([
        descripcion,
        m.accountId,
        opciones.categoriaDe?.(m) ?? m.category,
        m.originalCurrency?.trim().toUpperCase() ?? '',
      ]);
    const valores = grupo.get(clave);
    if (valores) valores.push(m);
    else grupo.set(clave, [m]);
  }
  const recientes = (a: EvidenciaDeRecurrencia, b: EvidenciaDeRecurrencia): number =>
    b.ultimaFecha.localeCompare(a.ultimaFecha) || a.descripcion.localeCompare(b.descripcion);

  return {
    confirmadas: [...vinculadas].map(([clave, ms]) => evidencia(clave, ms)).sort(recientes),
    candidatas: [...sinVinculo]
      .filter(([, ms]) => habitual(ms))
      .map(([clave, ms]) => evidencia(clave, ms))
      .sort(recientes),
  };
}
