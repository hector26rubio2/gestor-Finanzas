import { OBLIGATION_DIRECTION, type ApiObligation } from '@core/api/obligations.api';
import {
  ASIENTO_DE_OBLIGACION,
  abonosDeObligacion,
  capitalDeObligacion,
  derivarCompromisos,
  pagosQueCubrenCuotas,
} from '@core/compromisos';
import { parseMoney, sumBy, decimalsFor } from '@core/utils/money';
import { addMonthsToIso } from '@core/utils/dates';
import { cuotaFija, enFraccion } from '@core/utils/tasas';

export type DireccionDePuntualidad = 'por-cobrar' | 'por-pagar';
export type EstadoDePuntualidad = 'al-dia' | 'tarde' | 'pendiente' | 'sin-evidencia';
export type MotivoDePuntualidad =
  | 'pago-registrado'
  | 'incompleta-al-corte'
  | 'sin-vencimiento'
  | 'asientos-insuficientes'
  | 'cronograma-anterior'
  | 'cierre-sin-pago-comprobable';

type Asiento = NonNullable<ApiObligation['entries']>[number];

export interface FilaDePuntualidad {
  readonly id: string;
  readonly obligacionId: string;
  readonly contraparteId: string;
  readonly contraparte: string;
  readonly descripcion: string | null;
  readonly direccion: DireccionDePuntualidad;
  readonly fechaPactada: string | null;
  readonly fechaPago: string | null;
  readonly movimientoId: string | null;
  readonly numeroCuota: number | null;
  readonly totalCuotas: number | null;
  readonly estado: EstadoDePuntualidad;
  readonly diasDeAtraso: number | null;
  readonly motivo: MotivoDePuntualidad;
  readonly moneda: string;
  readonly montoPendienteAlCorte: number | null;
}

export interface GrupoDePuntualidad {
  readonly clave: string;
  readonly contraparteId: string;
  readonly contraparte: string;
  readonly direccion: DireccionDePuntualidad;
  readonly total: number;
  readonly alDia: number;
  readonly tarde: number;
  readonly pendiente: number;
  readonly sinEvidencia: number;
}

interface EntradaDePuntualidad {
  readonly obligaciones: readonly ApiObligation[];
  readonly desde: string;
  readonly hasta: string;
  readonly alCorte: string;
}

const DIA_MS = 86_400_000;
const ACTIVA = 1;
const APERTURAS: ReadonlySet<number> = new Set([ASIENTO_DE_OBLIGACION.desembolso, ASIENTO_DE_OBLIGACION.cargo]);

function fechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(valor + 'T00:00:00Z');
  return Number.isFinite(+fecha) && fecha.toISOString().slice(0, 10) === valor;
}

function importeValido(m: Asiento['principalDelta'], moneda: string): boolean {
  return m.currency === moneda && /^-?\d+(?:\.\d+)?$/.test(m.amount) && Number.isFinite(Number(m.amount));
}

/** Conserva un pago revertido después del corte; se descarta el par si el reverso ya estaba registrado al corte. */
function asientosAlCorte(o: ApiObligation, alCorte: string): Asiento[] | null {
  if (!o.entries?.length) return null;
  const porId = new Map<string, Asiento>();
  for (const asiento of o.entries) {
    if (!fechaValida(asiento.date) || asiento.date < o.openedOn) return null;
    if (asiento.id) {
      if (porId.has(asiento.id)) return null;
      porId.set(asiento.id, asiento);
    }
  }
  const incluidos = o.entries.filter((asiento) => asiento.date <= alCorte);
  const revertidos = new Set<string>();
  for (const asiento of incluidos) {
    if (
      !importeValido(asiento.principalDelta, o.currency) ||
      (asiento.interestDelta && !importeValido(asiento.interestDelta, o.currency))
    )
      return null;
    if (asiento.reversalOf) {
      const original = porId.get(asiento.reversalOf);
      if (!original || original.date > asiento.date) return null;
      revertidos.add(asiento.reversalOf);
    }
    if (asiento.reversedBy) {
      const reverso = porId.get(asiento.reversedBy);
      if (!asiento.id || !reverso || reverso.reversalOf !== asiento.id) return null;
    }
  }
  const efectivos = incluidos
    .filter((asiento) => !asiento.reversalOf && (!asiento.id || !revertidos.has(asiento.id)))
    .map((asiento) => (asiento.reversedBy ? { ...asiento, reversedBy: null } : asiento));
  return efectivos.some((a) => APERTURAS.has(a.type) && parseMoney(a.principalDelta) > 0) ? efectivos : null;
}

type Pago = { fecha: string; movimientoId: string | null };

function terminarVencimientoUnico(asientos: readonly Asiento[], moneda: string) {
  let pendiente = 0;
  let pago: Pago | null = null;
  for (const asiento of [...asientos].sort((a, b) => a.date.localeCompare(b.date))) {
    const anterior = pendiente;
    const interes = asiento.interestDelta ? parseMoney(asiento.interestDelta) : 0;
    pendiente = sumBy([pendiente, parseMoney(asiento.principalDelta), interes], (m) => m, moneda);
    if (pendiente > 0) pago = null;
    else if (anterior > 0 && asiento.type === ASIENTO_DE_OBLIGACION.pago) {
      pago = { fecha: asiento.date, movimientoId: asiento.movement ?? null };
    }
  }
  return { pendiente: Math.max(0, pendiente), pago };
}

function fila(
  o: ApiObligation,
  fechaPactada: string | null,
  numeroCuota: number | null,
  totalCuotas: number | null,
  pago: Pago | null,
  motivo: MotivoDePuntualidad,
  pendiente: number | null = null,
): FilaDePuntualidad {
  const fechaPago = pago?.fecha ?? null;
  const diasDeAtraso =
    fechaPactada && fechaPago ? Math.max(0, (Date.parse(fechaPago) - Date.parse(fechaPactada)) / DIA_MS) : null;
  const estado =
    diasDeAtraso !== null
      ? diasDeAtraso > 0
        ? 'tarde'
        : 'al-dia'
      : motivo === 'incompleta-al-corte'
        ? 'pendiente'
        : 'sin-evidencia';
  return {
    id: JSON.stringify([o.id, fechaPactada, motivo === 'cronograma-anterior' ? motivo : null]),
    obligacionId: o.id,
    contraparteId: o.counterparty.id,
    contraparte: o.counterparty.name,
    descripcion: o.description,
    direccion: o.direction === OBLIGATION_DIRECTION.receivable ? 'por-cobrar' : 'por-pagar',
    fechaPactada,
    fechaPago,
    movimientoId: pago?.movimientoId ?? null,
    numeroCuota,
    totalCuotas,
    estado,
    diasDeAtraso,
    motivo,
    moneda: o.currency,
    montoPendienteAlCorte: estado === 'pendiente' ? pendiente : null,
  };
}

function datosDelCronograma(
  o: ApiObligation,
  desde: string,
  hasta: string,
  alCorte: string,
  asientos: readonly Asiento[],
) {
  // derivarCompromisos usa los términos pactados y el pago que cubre cada tramo del capital, no el saldo actual.
  return derivarCompromisos({
    desde,
    hasta,
    hoy: alCorte,
    tarjetas: [],
    deudaDeTarjeta: () => 0,
    recurrentes: [],
    ocurrencias: [],
    obligaciones: [
      { ...o, entries: asientos, status: ACTIVA, totalOutstanding: { amount: '0', currency: o.currency } },
    ],
  });
}

/**
 * El cronograma compartido atribuye capital. Con intereses, el capital por sí solo no demuestra
 * pago de la cuota: el backend admite asignación manual y guarda la mora por separado.
 */
function completarCuotasConInteres(o: ApiObligation, asientos: readonly Asiento[], meses: number) {
  const cronograma = o.terms?.capitalSchedule;
  const tasa = o.terms?.monthlyRate ?? 0;
  if (!tasa) return null;
  if (!Number.isFinite(tasa) || tasa < 0) return { confiable: false, pagos: new Map<number, Pago>() };
  const historica = { ...o, entries: asientos };
  const capital = cronograma ? parseMoney(cronograma.principalAfter) : capitalDeObligacion(historica);
  const corriente = cronograma
    ? parseMoney(cronograma.plan.regularPayment)
    : cuotaFija(capital, enFraccion(tasa), meses);
  const ultima = cronograma ? parseMoney(cronograma.plan.lastPayment) : corriente;
  if (!(corriente > 0) || !(ultima > 0) || !Number.isFinite(corriente + ultima)) {
    return { confiable: false, pagos: new Map<number, Pago>() };
  }

  const primero = cronograma ? asientos.findIndex((a) => a.id === cronograma.entryId) + 1 : 0;
  const ordinarios = abonosDeObligacion(historica)
    .filter((a) => asientos.indexOf(a) >= primero)
    .sort((a, b) => a.date.localeCompare(b.date));
  const porCapital = pagosQueCubrenCuotas(historica);
  const pagos = new Map<number, Pago>();
  let indice = 0;
  let acumulado = 0;
  let exigible = 0;
  const tolerancia = 0.5 * 10 ** -decimalsFor(o.currency);

  for (let numero = 1; numero <= meses; numero++) {
    exigible += numero === meses ? ultima : corriente;
    const pruebaDeCapital = porCapital.get(numero);
    if (!pruebaDeCapital) break;
    const posicionDeCapital = ordinarios.indexOf(pruebaDeCapital);
    while (indice < ordinarios.length && (acumulado + tolerancia < exigible || indice <= posicionDeCapital)) {
      const abono = ordinarios[indice++];
      if (
        !abono.interestDelta ||
        !importeValido(abono.interestDelta, o.currency) ||
        (abono.lateInterestPaid && !importeValido(abono.lateInterestPaid, o.currency))
      )
        return { confiable: false, pagos };
      const interes = -parseMoney(abono.interestDelta);
      const mora = abono.lateInterestPaid ? parseMoney(abono.lateInterestPaid) : 0;
      if (interes < 0 || mora < 0 || mora > interes) return { confiable: false, pagos };
      acumulado = sumBy([acumulado, -parseMoney(abono.principalDelta), interes - mora], (m) => m, o.currency);
    }
    if (indice <= posicionDeCapital || acumulado + tolerancia < exigible) break;
    const abono = ordinarios[indice - 1];
    if (abono) pagos.set(numero, { fecha: abono.date, movimientoId: abono.movement ?? null });
  }
  return { confiable: true, pagos };
}

function filasDeObligacion(o: ApiObligation, desde: string, fin: string, alCorte: string): FilaDePuntualidad[] {
  if (!fechaValida(o.openedOn) || o.openedOn > fin) return [];
  const asientos = asientosAlCorte(o, alCorte);
  const cronograma = o.terms?.capitalSchedule;
  const terminos = cronograma?.plan.remainingPayments ?? o.terms?.termMonths ?? null;
  const filas: FilaDePuntualidad[] = [];
  if (cronograma && (!fechaValida(cronograma.firstPayment) || !fechaValida(cronograma.appliedOn))) {
    return [fila(o, null, null, null, null, 'asientos-insuficientes')];
  }
  if (cronograma && addMonthsToIso(o.openedOn, 1) < cronograma.firstPayment && desde < cronograma.firstPayment) {
    // La API conserva solamente el último cronograma; no reconstruir fechas pactadas anteriores con las condiciones nuevas.
    filas.push(fila(o, null, null, null, null, 'cronograma-anterior'));
  }
  const vigente =
    asientos && (!cronograma || (cronograma.appliedOn <= alCorte && asientos.some((a) => a.id === cronograma.entryId)));
  if (cronograma && (!terminos || cronograma.appliedOn > alCorte)) return filas;
  if (terminos && Number.isSafeInteger(terminos) && terminos > 0 && terminos <= 1200) {
    const pagoOrdinario = vigente ? completarCuotasConInteres(o, asientos, terminos) : null;
    for (const cuota of datosDelCronograma(o, desde, fin, alCorte, vigente ? asientos : [])) {
      const pago = vigente
        ? pagoOrdinario
          ? (pagoOrdinario.pagos.get(cuota.numeroDeCuota ?? 0) ?? null)
          : (cuota.pagoQueCompleto ?? null)
        : null;
      const motivo = pago
        ? 'pago-registrado'
        : !vigente || pagoOrdinario?.confiable === false
          ? 'asientos-insuficientes'
          : o.status === ACTIVA
            ? 'incompleta-al-corte'
            : 'cierre-sin-pago-comprobable';
      filas.push(fila(o, cuota.fecha, cuota.numeroDeCuota ?? null, cuota.totalDeCuotas ?? null, pago, motivo));
    }
    return filas;
  }

  if (terminos !== null && terminos !== 0) return [fila(o, null, null, null, null, 'asientos-insuficientes')];
  if (!o.dueOn || !fechaValida(o.dueOn) || o.dueOn < o.openedOn) {
    if (o.openedOn >= desde) filas.push(fila(o, null, null, null, null, 'sin-vencimiento'));
    return filas;
  }
  if (o.dueOn < desde || o.dueOn > fin) return filas;
  if (!asientos) return [fila(o, o.dueOn, null, null, null, 'asientos-insuficientes')];
  const cierre = terminarVencimientoUnico(asientos, o.currency);
  if (cierre.pago) return [fila(o, o.dueOn, null, null, cierre.pago, 'pago-registrado')];
  if (o.status === ACTIVA && cierre.pendiente > 0) {
    return [fila(o, o.dueOn, null, null, null, 'incompleta-al-corte', cierre.pendiente)];
  }
  return [fila(o, o.dueOn, null, null, null, 'cierre-sin-pago-comprobable')];
}

/** Matriz descriptiva al corte, agrupada por vencimiento pactado y sin usar saldos actuales o pagos futuros. */
export function puntualidadDeObligaciones({ obligaciones, desde, hasta, alCorte }: EntradaDePuntualidad): {
  readonly filas: readonly FilaDePuntualidad[];
  readonly grupos: readonly GrupoDePuntualidad[];
} {
  if (![desde, hasta, alCorte].every(fechaValida) || desde > hasta || desde > alCorte) return { filas: [], grupos: [] };
  const fin = hasta < alCorte ? hasta : alCorte;
  const atendidas = new Set<string>();
  const filas: FilaDePuntualidad[] = [];
  for (const o of obligaciones) {
    if (atendidas.has(o.id) || !Object.values(OBLIGATION_DIRECTION).includes(o.direction)) continue;
    atendidas.add(o.id);
    filas.push(...filasDeObligacion(o, desde, fin, alCorte));
  }
  filas.sort(
    (a, b) =>
      (a.fechaPactada ?? '9999').localeCompare(b.fechaPactada ?? '9999') ||
      a.contraparte.localeCompare(b.contraparte) ||
      a.id.localeCompare(b.id),
  );
  const grupos = new Map<string, FilaDePuntualidad[]>();
  for (const f of filas) {
    const clave = JSON.stringify([f.contraparteId, f.direccion]);
    const lista = grupos.get(clave) ?? [];
    lista.push(f);
    grupos.set(clave, lista);
  }
  return {
    filas,
    grupos: [...grupos].map(([clave, lista]) => {
      const { contraparteId, contraparte, direccion } = lista[0];
      return {
        clave,
        contraparteId,
        contraparte,
        direccion,
        total: lista.length,
        alDia: lista.filter((f) => f.estado === 'al-dia').length,
        tarde: lista.filter((f) => f.estado === 'tarde').length,
        pendiente: lista.filter((f) => f.estado === 'pendiente').length,
        sinEvidencia: lista.filter((f) => f.estado === 'sin-evidencia').length,
      };
    }),
  };
}
