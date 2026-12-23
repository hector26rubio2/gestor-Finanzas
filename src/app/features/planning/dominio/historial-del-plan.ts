import type { MesDeLiquidez } from './liquidez-del-plan';
import { clasificar, type Movement } from '@core/state';

export interface FotoDelPlan {
  id: string;
  nombre: string;
  fecha: string;
  moneda: string;
  meses: readonly { mes: string; previsto: number }[];
}
export function fotoDelPlan(
  id: string,
  nombre: string,
  hoy: string,
  moneda: string,
  meses: readonly MesDeLiquidez[],
): FotoDelPlan {
  return {
    id,
    nombre,
    fecha: hoy,
    moneda,
    meses: meses.filter((m) => m.id > hoy.slice(0, 7)).map((m) => ({ mes: m.id, previsto: m.flujoPropuesto })),
  };
}
export function leerFotos(valor: unknown): FotoDelPlan[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .slice(0, 20)
    .filter(
      (p): p is FotoDelPlan =>
        !!p &&
        typeof p.id === 'string' &&
        typeof p.nombre === 'string' &&
        typeof p.fecha === 'string' &&
        /^[A-Z]{3}$/.test(p.moneda) &&
        Array.isArray(p.meses) &&
        p.meses.length <= 12 &&
        p.meses.every(
          (m: FotoDelPlan['meses'][number]) =>
            !!m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m.mes) && Number.isFinite(m.previsto),
        ),
    );
}
export function conciliarFoto(
  foto: FotoDelPlan,
  movimientos: readonly Movement[],
  cuentas: ReadonlySet<string>,
  cobertura: { start: string; end: string },
  completos: boolean,
  hoy: string,
) {
  const porMes = new Map<string, number>();
  const vistos = new Set<string>();
  for (const m of movimientos) {
    if (
      !cuentas.has(m.accountId) ||
      m.anulado ||
      m.status !== 'confirmed' ||
      vistos.has(m.id) ||
      !Number.isFinite(m.amount)
    )
      continue;
    const flujo = clasificar(m).flujo;
    if (flujo !== 'entra' && flujo !== 'sale') continue;
    vistos.add(m.id);
    const mes = m.date.slice(0, 7);
    porMes.set(mes, (porMes.get(mes) ?? 0) + (flujo === 'entra' ? 1 : -1) * Math.round(Math.abs(m.amount) * 100));
  }
  return foto.meses.map(({ mes, previsto }) => {
    const [anio, numero] = mes.split('-').map(Number);
    const fin = new Date(Date.UTC(anio, numero, 0)).toISOString().slice(0, 10);
    const real =
      completos && fin < hoy && cobertura.start <= mes + '-01' && cobertura.end >= fin
        ? (porMes.get(mes) ?? 0) / 100
        : null;
    return { mes, previsto, real, diferencia: real === null ? null : Math.round((real - previsto) * 100) / 100 };
  });
}

/** Conserva la primera proyección de cada mes que se guarda, aunque el borrador cambie. */
export function estadoConCierreAutomatico(
  estado: string,
  hoy: string,
  moneda: string,
  meses: readonly MesDeLiquidez[],
  nombre: string,
): string {
  if (!meses.length) return estado;
  try {
    const contenido = JSON.parse(estado) as { version: number; fotosDelPlan?: FotoDelPlan[] };
    if (contenido.version !== 1) return estado;
    const anteriores = leerFotos(contenido.fotosDelPlan);
    const id = 'cierre-auto:' + hoy.slice(0, 7) + ':' + moneda;
    if (anteriores.some((f) => f.id === id) || anteriores.length >= 20) return estado;
    const yaPrevistos = new Set(
      anteriores
        .filter((f) => f.id.startsWith('cierre-auto:') && f.moneda === moneda)
        .flatMap((f) => f.meses.map((p) => p.mes)),
    );
    const foto = fotoDelPlan(
      id,
      nombre,
      hoy,
      moneda,
      meses.filter((m) => !yaPrevistos.has(m.id)),
    );
    return foto.meses.length ? JSON.stringify({ ...contenido, fotosDelPlan: [foto, ...anteriores] }) : estado;
  } catch {
    return estado;
  }
}

/** Las fotos automáticas de cierre son evidencia histórica, no instrucciones de ejecución.
 * Mantiene todas las demás diferencias (incluidas fotos manuales) como cambios pendientes.
 */
export function mismoPlanPublicable(base: string | null, actual: string): boolean {
  const comparable = (json: string | null): string | null => {
    if (json === null) return null;
    try {
      const { fotosDelPlan, ...estado } = JSON.parse(json) as { version: number; fotosDelPlan?: unknown };
      if (estado.version !== 1 || (fotosDelPlan !== undefined && !Array.isArray(fotosDelPlan))) return null;
      const fotos = (fotosDelPlan ?? []) as unknown[];
      const manuales = fotos.filter((foto) => {
        const id = (foto as { id?: unknown } | null)?.id;
        return typeof id !== 'string' || !id.startsWith('cierre-auto:');
      });
      return JSON.stringify({ ...estado, fotosDelPlan: manuales });
    } catch {
      return null;
    }
  };
  const guardado = comparable(base);
  return guardado !== null && guardado === comparable(actual);
}
