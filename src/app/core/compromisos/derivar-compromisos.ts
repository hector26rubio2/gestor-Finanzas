import type { ApiObligation } from '@core/api/obligations.api';
import type { ApiProjectedOccurrence, ApiRecurrence } from '@core/api/recurrences.api';
import { cuotaEnCurso } from '@core/modelo/mappers/movements.mapper';
import { addDaysToIso, addMonthsToIso } from '@core/utils/dates';
import { parseMoney } from '@core/utils/money';
import { cuotaDeObligacion, obligacionReversada, obligacionSaldada, pagosQueCubrenCuotas } from './cuota-de-obligacion';
import { fechasDeTarjeta, type RangoDeFechas } from './fechas-de-tarjeta';

export type TipoDeCompromiso = 'pago-tarjeta' | 'corte-tarjeta' | 'cuota-obligacion' | 'recurrente' | 'accion-de-plan';
export type EstadoDeCompromiso = 'vencido' | 'pendiente' | 'programado' | 'pagado' | 'sin-confirmar';

export interface Compromiso {
  id: string;
  fecha: string;
  tipo: TipoDeCompromiso;
  titulo: string;
  monto: number | null;
  moneda: string;
  cuentaId: string | null;
  origenId: string;
  estado: EstadoDeCompromiso;
  ruta?: string;
  personaId?: string;
  cantidad?: number;
  numeroDeCuota?: number;
  totalDeCuotas?: number;
  pagoQueCompleto?: { fecha: string; movimientoId: string | null };
}

export interface TarjetaDeCompromisos {
  id: string;
  name: string;
  currency: string;
  cutDay?: number;
  dueDay?: number;
}

export interface EntradaDeCompromisos extends RangoDeFechas {
  hoy: string;
  tarjetas: readonly TarjetaDeCompromisos[];
  deudaDeTarjeta: (tarjetaId: string) => number;
  ocurrencias: readonly ApiProjectedOccurrence[];
  recurrentes: readonly ApiRecurrence[];
  obligaciones: readonly ApiObligation[];
}

const RUTA_DE_CUENTAS = '/accounts';
const RUTA_DE_PERSONAS = '/people';
const RUTA_DEL_CALENDARIO = '/calendar';

const PESO_DEL_ESTADO: Readonly<Record<EstadoDeCompromiso, number>> = {
  vencido: 0,
  pendiente: 1,
  programado: 2,
  pagado: 3,
  'sin-confirmar': 4,
};

const PESO_DEL_TIPO: Readonly<Record<TipoDeCompromiso, number>> = {
  'pago-tarjeta': 0,
  'cuota-obligacion': 1,
  recurrente: 2,
  'corte-tarjeta': 3,
  'accion-de-plan': 4,
};

function estadoPorFecha(fecha: string, hoy: string): EstadoDeCompromiso {
  if (fecha < hoy) return 'vencido';
  return fecha === hoy ? 'pendiente' : 'programado';
}

function enRango(fecha: string, rango: RangoDeFechas): boolean {
  return fecha >= rango.desde && fecha <= rango.hasta;
}

function deTarjetas(entrada: EntradaDeCompromisos): Compromiso[] {
  const tarjetas = new Map(entrada.tarjetas.map((tarjeta) => [tarjeta.id, tarjeta]));
  const fechas = fechasDeTarjeta(entrada.tarjetas, entrada);
  return [...fechas].flatMap(([fecha, dia]) =>
    dia.map((item): Compromiso => {
      const tarjeta = tarjetas.get(item.tarjetaId)!;
      const base = {
        id: `${item.tipo}-tarjeta:${item.tarjetaId}:${fecha}`,
        fecha,
        titulo: item.nombre,
        moneda: tarjeta.currency,
        cuentaId: item.tarjetaId,
        origenId: item.tarjetaId,
        ruta: RUTA_DE_CUENTAS,
      };
      if (item.tipo === 'corte')
        return {
          ...base,
          tipo: 'corte-tarjeta',
          monto: null,
          estado: fecha < entrada.hoy ? 'pagado' : 'programado',
        };
      // La deuda actual no demuestra qué pasó con un extracto anterior.
      if (fecha < entrada.hoy) return { ...base, tipo: 'pago-tarjeta', monto: null, estado: 'sin-confirmar' };
      const deuda = entrada.deudaDeTarjeta(item.tarjetaId);
      const estado: EstadoDeCompromiso = deuda > 0 ? 'pendiente' : 'programado';
      return { ...base, tipo: 'pago-tarjeta', monto: deuda > 0 ? deuda : null, estado };
    }),
  );
}

function deRecurrentes(entrada: EntradaDeCompromisos): Compromiso[] {
  const porId = new Map(entrada.recurrentes.map((recurrente) => [recurrente.id, recurrente]));
  const cuentaDe = (id: string) => {
    const recurrente = porId.get(id);
    return (
      recurrente?.sourceAccount ??
      recurrente?.destinationAccount ??
      recurrente?.target['card'] ??
      recurrente?.target['account'] ??
      null
    );
  };
  const proyectadas = entrada.ocurrencias
    .filter((item) => enRango(item.occurrence, entrada))
    .map((item): Compromiso => ({
      id: `recurrente:${item.recurrence.id}:${item.occurrence}`,
      fecha: item.occurrence,
      tipo: 'recurrente',
      titulo: item.recurrence.name,
      monto: parseMoney(item.amount),
      moneda: item.amount.currency,
      cuentaId: cuentaDe(item.recurrence.id),
      origenId: item.recurrence.id,
      ruta: RUTA_DEL_CALENDARIO,
      estado: estadoPorFecha(item.occurrence, entrada.hoy),
    }));
  const materializadas = entrada.recurrentes.flatMap((recurrente) =>
    recurrente.materializedOccurrences
      .filter((fecha) => enRango(fecha, entrada))
      .map((fecha): Compromiso => ({
        id: `recurrente:${recurrente.id}:${fecha}`,
        fecha,
        tipo: 'recurrente',
        titulo: recurrente.name,
        monto: parseMoney(recurrente.amount),
        moneda: recurrente.amount.currency,
        cuentaId: cuentaDe(recurrente.id),
        origenId: recurrente.id,
        ruta: RUTA_DEL_CALENDARIO,
        estado: 'pagado',
      })),
  );
  const materializadasPorId = new Map(materializadas.map((item) => [item.id, item]));
  return [...proyectadas.filter((item) => !materializadasPorId.has(item.id)), ...materializadasPorId.values()];
}

function deObligacion(obligacion: ApiObligation, entrada: EntradaDeCompromisos): Compromiso[] {
  if (obligacionReversada(obligacion)) return [];
  const saldada = obligacionSaldada(obligacion);
  const base = {
    tipo: 'cuota-obligacion' as const,
    titulo: obligacion.description?.trim() || obligacion.counterparty.name,
    moneda: obligacion.currency,
    cuentaId: null,
    origenId: obligacion.id,
    ruta: RUTA_DE_PERSONAS,
    personaId: obligacion.counterparty.id,
  };
  const cronograma = obligacion.terms?.capitalSchedule;
  const total = cronograma?.plan.remainingPayments ?? obligacion.terms?.termMonths;
  if (cronograma && !total) return [];
  if (!total) {
    if (!obligacion.dueOn || !enRango(obligacion.dueOn, entrada)) return [];
    return [
      {
        ...base,
        id: `cuota-obligacion:${obligacion.id}:${obligacion.dueOn}`,
        fecha: obligacion.dueOn,
        monto: parseMoney(obligacion.totalOutstanding),
        estado: saldada ? 'pagado' : estadoPorFecha(obligacion.dueOn, entrada.hoy),
      },
    ];
  }
  const monto = cuotaDeObligacion(obligacion) || null;
  const abonos = pagosQueCubrenCuotas(obligacion);
  const primera = cronograma ? 1 : Math.max(1, cuotaEnCurso(obligacion.openedOn, total, entrada.desde) - 1);
  const cuotas: Compromiso[] = [];
  for (let numero = primera; numero <= total; numero++) {
    const fecha = cronograma
      ? addMonthsToIso(cronograma.firstPayment, numero - 1)
      : addMonthsToIso(obligacion.openedOn, numero);
    if (fecha > entrada.hasta) break;
    if (fecha < entrada.desde) continue;
    const pago = abonos.get(numero);
    cuotas.push({
      ...base,
      id: `cuota-obligacion:${obligacion.id}:${fecha}`,
      fecha,
      monto: cronograma && numero === total ? parseMoney(cronograma.plan.lastPayment) : monto,
      numeroDeCuota: numero,
      totalDeCuotas: total,
      estado: saldada || pago ? 'pagado' : estadoPorFecha(fecha, entrada.hoy),
      ...(pago ? { pagoQueCompleto: { fecha: pago.date, movimientoId: pago.movement ?? null } } : {}),
    });
  }
  return cuotas;
}

export function ordenarCompromisos(compromisos: readonly Compromiso[]): Compromiso[] {
  return [...compromisos].sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      PESO_DEL_ESTADO[a.estado] - PESO_DEL_ESTADO[b.estado] ||
      PESO_DEL_TIPO[a.tipo] - PESO_DEL_TIPO[b.tipo] ||
      a.titulo.localeCompare(b.titulo),
  );
}

export function derivarCompromisos(entrada: EntradaDeCompromisos): Compromiso[] {
  return ordenarCompromisos([
    ...deTarjetas(entrada),
    ...deRecurrentes(entrada),
    ...entrada.obligaciones.flatMap((obligacion) => deObligacion(obligacion, entrada)),
  ]);
}

export function compromisosDelDia(lista: readonly Compromiso[], fecha: string): Compromiso[] {
  return lista.filter((compromiso) => compromiso.fecha === fecha);
}

export function proximos(lista: readonly Compromiso[], hoy: string, dias: number): Compromiso[] {
  const limite = addDaysToIso(hoy, dias);
  const vencidos = new Map<string, Compromiso>();
  const futuros: Compromiso[] = [];
  for (const compromiso of lista) {
    if (compromiso.estado === 'pagado' || compromiso.estado === 'sin-confirmar' || compromiso.fecha > limite) continue;
    if (compromiso.estado !== 'vencido') {
      futuros.push(compromiso);
      continue;
    }
    const clave = `${compromiso.tipo}:${compromiso.origenId}`;
    const previo = vencidos.get(clave);
    vencidos.set(
      clave,
      previo
        ? {
            ...previo,
            cantidad: (previo.cantidad ?? 1) + 1,
            monto: previo.monto === null || compromiso.monto === null ? null : previo.monto + compromiso.monto,
          }
        : compromiso,
    );
  }
  return [...vencidos.values(), ...futuros];
}
