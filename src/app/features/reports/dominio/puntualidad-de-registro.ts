import type { Movement } from '@core/state';

export type MovimientoParaPuntualidad = Pick<
  Movement,
  'id' | 'description' | 'date' | 'registradoEl' | 'recurrenceId' | 'status' | 'anulado'
>;

export interface OcurrenciaParaPuntualidad {
  readonly recurrence: { readonly id: string; readonly name: string };
  readonly occurrence: string;
}

export interface OcurrenciaComprobada {
  readonly movimientoId: string;
  readonly recurrenciaId: string;
  readonly fechaEsperada: string;
  /** Fecha verificada fuera de la fecha contable asignada al materializar. */
  readonly fechaOcurrida: string;
}

export interface EvidenciasDePuntualidad {
  readonly materializadas?: readonly { readonly id: string; readonly materializedOccurrences: readonly string[] }[];
  readonly proyectadas?: readonly OcurrenciaParaPuntualidad[];
  readonly comprobadas?: readonly OcurrenciaComprobada[];
}

export interface RegistroDePuntualidad {
  readonly movimientoId: string;
  readonly recurrenciaId: string | null;
  readonly descripcion: string;
  readonly fechaEfectiva: string | null;
  readonly fechaEsperada: string | null;
  readonly fechaOcurrida: string | null;
  readonly fechaDeRegistro: string | null;
  readonly diasParaRegistrar: number | null;
  readonly diasDeOcurrencia: number | null;
  readonly evidencia: 'independiente' | 'programada' | 'sinVinculo' | 'sinEvidencia';
  readonly estado: 'registrada' | 'efectivaFutura';
}

export interface OcurrenciaSinRegistro {
  readonly recurrenciaId: string;
  readonly descripcion: string;
  readonly fechaEsperada: string;
  readonly estado: 'futura' | 'previstaHoy' | 'sinRegistro';
}

const MS_POR_DIA = 86_400_000;
const fechaDeColombia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function dia(iso: string | null): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const fecha = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(fecha.valueOf()) && fecha.toISOString().slice(0, 10) === iso
    ? fecha.valueOf() / MS_POR_DIA
    : null;
}

export function fechaDeRegistroEnColombia(createdAt?: string | null): string | null {
  if (
    !createdAt ||
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(createdAt) ||
    dia(createdAt.slice(0, 10)) === null
  )
    return null;
  const fecha = new Date(createdAt);
  if (!Number.isFinite(fecha.valueOf())) return null;
  const partes = fechaDeColombia.formatToParts(fecha);
  const leer = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value;
  return [leer('year')?.padStart(4, '0'), leer('month'), leer('day')].join('-');
}

function diferencia(fecha: string | null, desde: string | null): number | null {
  const final = dia(fecha);
  const inicial = dia(desde);
  return final === null || inicial === null ? null : final - inicial;
}

function fechasMaterializadas(evidencias: EvidenciasDePuntualidad): ReadonlyMap<string, ReadonlySet<string>> {
  const porRecurrencia = new Map<string, Set<string>>();
  for (const { id, materializedOccurrences } of evidencias.materializadas ?? []) {
    const fechas = porRecurrencia.get(id) ?? new Set<string>();
    for (const fecha of materializedOccurrences) {
      if (dia(fecha) !== null) fechas.add(fecha);
    }
    porRecurrencia.set(id, fechas);
  }
  return porRecurrencia;
}

function evidenciaComprobada(evidencias: EvidenciasDePuntualidad) {
  const porMovimiento = new Map<string, OcurrenciaComprobada | null>();
  for (const evidencia of evidencias.comprobadas ?? []) {
    if (
      !evidencia.movimientoId ||
      !evidencia.recurrenciaId ||
      dia(evidencia.fechaEsperada) === null ||
      dia(evidencia.fechaOcurrida) === null
    )
      continue;
    const previa = porMovimiento.get(evidencia.movimientoId);
    if (previa === undefined) {
      porMovimiento.set(evidencia.movimientoId, evidencia);
    } else if (
      !previa ||
      previa.recurrenciaId !== evidencia.recurrenciaId ||
      previa.fechaEsperada !== evidencia.fechaEsperada ||
      previa.fechaOcurrida !== evidencia.fechaOcurrida
    ) {
      porMovimiento.set(evidencia.movimientoId, null);
    }
  }
  return porMovimiento;
}

/**
 * El sello de creación acredita cuándo se asentó en el libro, no cuándo ocurrió el pago,
 * cuándo sincronizó un banco ni si hubo mora. No reconstruye un mes desde el día de la regla.
 */
export function puntualidadDeRegistro(
  movimientos: readonly MovimientoParaPuntualidad[],
  evidencias: EvidenciasDePuntualidad,
  hoy: string,
): { registradas: readonly RegistroDePuntualidad[]; previstas: readonly OcurrenciaSinRegistro[] } {
  const materializadas = fechasMaterializadas(evidencias);
  const independientes = evidenciaComprobada(evidencias);
  const fechaDeHoyValida = dia(hoy) !== null;
  const registradas = movimientos.flatMap((m): RegistroDePuntualidad[] => {
    if (m.status !== 'confirmed' || m.anulado) return [];
    const fechaEfectiva = dia(m.date) !== null ? m.date : null;
    const fechaDeRegistro = fechaDeRegistroEnColombia(m.registradoEl);
    const id = m.recurrenceId || null;
    const prevista = independientes.get(m.id);
    const independiente = !!id && prevista?.recurrenciaId === id && fechaDeHoyValida && prevista.fechaOcurrida <= hoy;
    // Materializar copia la ocurrencia en la fecha contable: el cero resultante no mide puntualidad.
    const programada = !!id && !!fechaEfectiva && materializadas.get(id)?.has(fechaEfectiva);
    const fechaEsperada = independiente ? prevista.fechaEsperada : programada ? fechaEfectiva : null;
    const fechaOcurrida = independiente ? prevista.fechaOcurrida : null;
    const evidencia = independiente ? 'independiente' : programada ? 'programada' : id ? 'sinEvidencia' : 'sinVinculo';
    const estado = fechaDeHoyValida && !!fechaEfectiva && fechaEfectiva > hoy ? 'efectivaFutura' : 'registrada';
    return [
      {
        movimientoId: m.id,
        recurrenciaId: id,
        descripcion: m.description,
        fechaEfectiva,
        fechaEsperada,
        fechaOcurrida,
        fechaDeRegistro,
        diasParaRegistrar: diferencia(fechaDeRegistro, fechaEfectiva),
        diasDeOcurrencia: diferencia(fechaOcurrida, fechaEsperada),
        evidencia,
        estado,
      },
    ];
  });
  const previstas: OcurrenciaSinRegistro[] = [];
  const vistas = new Set(
    registradas.flatMap((registro) =>
      registro.evidencia === 'independiente' ? [JSON.stringify([registro.recurrenciaId, registro.fechaEsperada])] : [],
    ),
  );
  if (fechaDeHoyValida) {
    for (const { recurrence, occurrence } of evidencias.proyectadas ?? []) {
      if (!recurrence.id || dia(occurrence) === null || materializadas.get(recurrence.id)?.has(occurrence)) continue;
      // Sólo descartar una expectativa si hay un asiento con evidencia exacta; ni aproximaciones ni parecidos.
      const clave = JSON.stringify([recurrence.id, occurrence]);
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      previstas.push({
        recurrenciaId: recurrence.id,
        descripcion: recurrence.name,
        fechaEsperada: occurrence,
        estado: occurrence > hoy ? 'futura' : occurrence === hoy ? 'previstaHoy' : 'sinRegistro',
      });
    }
  }
  return {
    registradas: registradas.sort(
      (a, b) =>
        (b.fechaEfectiva ?? '').localeCompare(a.fechaEfectiva ?? '') || a.movimientoId.localeCompare(b.movimientoId),
    ),
    previstas: previstas.sort(
      (a, b) => a.fechaEsperada.localeCompare(b.fechaEsperada) || a.recurrenciaId.localeCompare(b.recurrenciaId),
    ),
  };
}
