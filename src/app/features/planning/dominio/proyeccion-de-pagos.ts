import { CursorDeDeuda, ordenarParaAbono, type Deuda, type OrdenDeAbono, type Palanca } from '@shared/proyecciones';

import { simularExtractosDeTarjeta, type TarjetaDelReparto } from './simular-extractos-de-tarjeta';

type Partida = Deuda & { readonly tasaConocida?: boolean };
type Extracto = ReturnType<typeof simularExtractosDeTarjeta>[number];

export interface EntradaProyeccionDePagos {
  readonly meses: readonly string[];
  readonly deudasBase: readonly Partida[];
  readonly deudasPropuesta: readonly Partida[];
  readonly abonoExtra: number | readonly number[];
  readonly inicioPropuesta?: string;
  readonly orden: OrdenDeAbono;
  readonly eventos?: readonly Palanca[];
  /** Solo tarjetas conciliadas, en la misma moneda que las deudas del plan. */
  readonly tarjetas?: readonly TarjetaDelReparto[];
}

interface CifrasDelPago {
  readonly saldo: number;
  readonly obligatorio: number;
  readonly intereses: number;
  /** Capital incluido en el pago obligatorio; el capital adicional se muestra como abono. */
  readonly capital: number;
  readonly abono: number;
  readonly cargos: number;
  readonly total: number;
  readonly datosIncompletos: boolean;
}

export interface PagoPorDeuda extends CifrasDelPago {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: Deuda['tipo'];
  readonly inicio: number;
  readonly extractoNativo?: Extracto;
}

export interface PagosDelMes extends CifrasDelPago {
  readonly detalle: readonly PagoPorDeuda[];
}

export interface FilaDePagos {
  readonly id: string;
  readonly base: PagosDelMes;
  readonly propuesta: PagosDelMes;
}

const centavos = (monto: number) => Math.round(monto * 100);
const dinero = (monto: number) => centavos(monto) / 100;
const positivo = (monto: number | undefined) =>
  monto !== undefined && Number.isFinite(monto) ? Math.max(0, monto) : 0;
const indiceDelPrimerExtracto = (meses: readonly string[], primerMes: string) => {
  if (!meses.length) return 0;
  const ordinal = (mes: string) => {
    const [anio, numero] = mes.split('-').map(Number);
    return anio * 12 + numero;
  };
  const coincidencia = meses.findIndex((mes) => mes >= primerMes);
  return coincidencia >= 0
    ? coincidencia
    : meses.length + Math.max(0, ordinal(primerMes) - ordinal(meses[meses.length - 1]) - 1);
};
const claveDeTarjeta = (t: TarjetaDelReparto) => 'tarjeta:' + t.id;
const pertenece = (d: Partida, id: string) =>
  d.tipo === 'tarjeta' && (d.id === id || d.grupo === id || d.id.startsWith(id + ':'));
const saldoTarjeta = (t: TarjetaDelReparto) =>
  t.compras.reduce((suma, compra) => suma + centavos(positivo(compra.pendiente)), 0) / 100;
const tasaValida = (d: Partida) => d.tasaConocida !== false && Number.isFinite(d.tasaMensual) && d.tasaMensual >= 0;
const tasaMensual = (d: Partida) => (tasaValida(d) ? d.tasaMensual : 0);
const afectaCondiciones = (a: Partida, b: Partida) =>
  a.saldo !== b.saldo ||
  a.tasaMensual !== b.tasaMensual ||
  a.tasaConocida !== b.tasaConocida ||
  a.cuotas !== b.cuotas ||
  a.desdeMes !== b.desdeMes ||
  a.cuotaPactada !== b.cuotaPactada ||
  a.saldoDesdeInicio !== b.saldoDesdeInicio ||
  a.prioridad !== b.prioridad ||
  a.grupo !== b.grupo;

function sumar(detalle: readonly PagoPorDeuda[]): PagosDelMes {
  const sum = (campo: Exclude<keyof CifrasDelPago, 'datosIncompletos'>) =>
    dinero(detalle.reduce((t, fila) => t + fila[campo], 0));
  return {
    saldo: sum('saldo'),
    obligatorio: sum('obligatorio'),
    intereses: sum('intereses'),
    capital: sum('capital'),
    abono: sum('abono'),
    cargos: sum('cargos'),
    total: sum('total'),
    datosIncompletos: detalle.some((d) => d.datosIncompletos),
    detalle,
  };
}

interface Abonable {
  readonly deuda: Partida;
  saldoDisponible(): number;
  abonar(monto: number): number;
  resultado(): PagoPorDeuda;
}

function crearPrestamo(deuda: Partida) {
  const cursor = new CursorDeDeuda({ ...deuda, tasaMensual: tasaMensual(deuda) });
  let conocida = tasaValida(deuda);
  return {
    inicio: cursor.inicio,
    saldoInicial: cursor.inicio === 0 || deuda.saldoDesdeInicio ? deuda.saldo : 0,
    paso(mes: number, abono: number, nuevaTasa: number | undefined): Abonable {
      if (mes >= cursor.inicio && nuevaTasa !== undefined) conocida = true;
      const cobro = cursor.cobrar(mes, nuevaTasa);
      const capital = dinero(cobro?.capital ?? 0);
      const intereses = dinero(cobro?.interes ?? 0);
      let aplicado = cobro ? cursor.abonar(abono) : 0;
      const obligatorio = dinero(capital + intereses);
      return {
        deuda: { ...deuda, tasaMensual: cursor.tasaVigente },
        saldoDisponible: () => (cobro ? dinero(cursor.pendiente) : 0),
        abonar(monto) {
          const extra = cursor.abonar(monto);
          aplicado += extra;
          return dinero(extra);
        },
        resultado() {
          const saldo = mes >= cursor.inicio || deuda.saldoDesdeInicio ? dinero(cursor.pendiente) : 0;
          return {
            id: deuda.id,
            nombre: deuda.nombre,
            tipo: deuda.tipo,
            inicio: cursor.inicio,
            saldo,
            obligatorio,
            capital,
            intereses,
            cargos: 0,
            abono: dinero(aplicado),
            total: dinero(obligatorio + aplicado),
            datosIncompletos: !conocida && (saldo > 0 || cobro !== null),
          };
        },
      };
    },
  };
}

/**
 * El extracto nativo es la fuente del mínimo, los intereses y la distribución por concepto.
 * Conservamos el saldo por compra para usar ese mismo motor al mes siguiente: no repetimos
 * el horizonte para calcular una sola cuota ni repartimos contra saldos estimados.
 */
function siguienteTarjeta(t: TarjetaDelReparto, extracto: Extracto): TarjetaDelReparto {
  const compras = t.compras.map((c) => ({
    ...c,
    pendiente: Math.max(0, centavos(c.pendiente) - centavos(c.cuotaDelMes)),
  }));
  const enOrden = [...compras].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  for (const parte of extracto.reparto) {
    let resto = centavos(parte.aplicado);
    for (const compra of enOrden) {
      if (compra.concepto !== parte.concepto || resto <= 0) continue;
      const baja = Math.min(resto, compra.pendiente);
      compra.pendiente -= baja;
      resto -= baja;
    }
  }
  return { ...t, compras: compras.filter((c) => c.pendiente > 0).map((c) => ({ ...c, pendiente: c.pendiente / 100 })) };
}

function crearTarjeta(tarjeta: TarjetaDelReparto, inicio: number, partidas: readonly Partida[]) {
  const id = claveDeTarjeta(tarjeta);
  const deuda: Partida = {
    id,
    nombre: tarjeta.nombre,
    tipo: 'tarjeta',
    saldo: saldoTarjeta(tarjeta),
    cuotas: 1,
    tasaMensual: Math.max(0, ...partidas.map(tasaMensual)),
  };
  let vigente = tarjeta;
  return {
    inicio,
    saldoInicial: deuda.saldo,
    paso(mes: number, pedido: number): Abonable {
      let extracto = mes >= inicio ? simularExtractosDeTarjeta(vigente, [pedido])[0] : undefined;
      return {
        deuda,
        saldoDisponible: () => extracto?.saldo ?? 0,
        abonar(monto) {
          if (!extracto) return 0;
          const anterior = extracto.aplicado;
          extracto = simularExtractosDeTarjeta(vigente, [pedido + monto])[0];
          return dinero(extracto.aplicado - anterior);
        },
        resultado() {
          const saldo = extracto?.saldo ?? saldoTarjeta(vigente);
          if (extracto && vigente.compras.length) vigente = siguienteTarjeta(vigente, extracto);
          return {
            id,
            nombre: deuda.nombre,
            tipo: 'tarjeta',
            inicio,
            saldo,
            obligatorio: extracto?.minimo ?? 0,
            capital: extracto?.capital ?? 0,
            intereses: extracto?.intereses ?? 0,
            abono: extracto?.aplicado ?? 0,
            cargos: dinero(extracto?.manejo ?? 0),
            total: dinero((extracto?.minimo ?? 0) + (extracto?.aplicado ?? 0)),
            datosIncompletos: extracto?.datosIncompletos ?? false,
            extractoNativo: extracto,
          };
        },
      };
    },
  };
}

function simular(
  meses: readonly string[],
  deudas: readonly Partida[],
  referencia: readonly Partida[],
  orden: OrdenDeAbono,
  eventos: readonly Palanca[],
  tarjetas: readonly TarjetaDelReparto[],
  abono: EntradaProyeccionDePagos['abonoExtra'],
) {
  const eventosPorMes = new Map<
    number,
    {
      abonos: Map<string, number>;
      tasas: Map<string, number>;
    }
  >();
  for (const p of eventos) {
    if (p.tipo === 'compra') continue;
    let fila = eventosPorMes.get(p.mes);
    if (!fila) {
      fila = { abonos: new Map(), tasas: new Map() };
      eventosPorMes.set(p.mes, fila);
    }
    if (p.tipo === 'abono') fila.abonos.set(p.deudaId, (fila.abonos.get(p.deudaId) ?? 0) + positivo(p.monto));
    else if (!fila.tasas.has(p.deudaId) && Number.isFinite(p.tasaMensual) && p.tasaMensual >= 0)
      fila.tasas.set(p.deudaId, p.tasaMensual);
  }
  const compras = eventos.flatMap<Partida>((p) =>
    p.tipo === 'compra' && p.monto > 0
      ? [
          {
            id: p.id,
            nombre: p.nombre,
            tipo: 'hipotetica',
            saldo: p.monto,
            desdeMes: p.mes,
            tasaMensual: p.tasaMensual,
            cuotas: p.cuotas,
          },
        ]
      : [],
  );
  const sustituidas = new Set<string>();
  const nativas = tarjetas.flatMap((t) => {
    const id = claveDeTarjeta(t);
    const inicio = indiceDelPrimerExtracto(meses, t.primerMes);
    const partidas = deudas.filter((d) => pertenece(d, id));
    const originales = referencia.filter((d) => pertenece(d, id));
    // Con condiciones de crédito alteradas, la tarjeta nativa ya no representa ese supuesto.
    if (
      !partidas.length ||
      partidas.some((d) => sustituidas.has(d.id)) ||
      partidas.length !== originales.length ||
      Math.abs(saldoTarjeta(t) - partidas.reduce((suma, d) => suma + d.saldo, 0)) > 1 ||
      partidas.some((d) => {
        const original = originales.find((o) => o.id === d.id);
        return !original || afectaCondiciones(original, d);
      }) ||
      eventos.some((p) => p.tipo === 'tasa' && (p.deudaId === id || partidas.some((d) => d.id === p.deudaId)))
    )
      return [];
    const ids = [...new Set([id, ...partidas.map((d) => d.id)])];
    for (const d of partidas) sustituidas.add(d.id);
    return [{ ids, cursor: crearTarjeta(t, inicio, partidas) }];
  });
  const otros = [...deudas, ...compras]
    .filter((d) => d.saldo > 0 && !sustituidas.has(d.id))
    .map((d) => ({ id: d.id, cursor: crearPrestamo(d) }));
  const todos = [...otros, ...nativas];
  const ultimoInicio = Math.max(0, ...todos.map((d) => d.cursor.inicio));
  const saldoInicial = dinero(todos.reduce((suma, d) => suma + d.cursor.saldoInicial, 0));
  const filas = meses.map((_, i) => {
    const previos = eventosPorMes.get(i);
    let sobrante = dinero(positivo(typeof abono === 'number' ? abono : abono[i]));
    const pasos = [
      ...otros.map((d) => d.cursor.paso(i, previos?.abonos.get(d.id) ?? 0, previos?.tasas.get(d.id))),
      ...nativas.map((d) =>
        d.cursor.paso(
          i,
          d.ids.reduce((monto, id) => monto + (previos?.abonos.get(id) ?? 0), 0),
        ),
      ),
    ];
    if (sobrante > 0) {
      const destinos = new Map(pasos.filter((p) => p.saldoDisponible() > 0).map((p) => [p.deuda.id, p]));
      const prioridad = ordenarParaAbono(
        [...destinos.values()].map((p) => ({ ...p.deuda, saldo: p.saldoDisponible() })),
        orden,
      );
      for (const deuda of prioridad) {
        if (sobrante <= 0) break;
        const aplicado = destinos.get(deuda.id)?.abonar(Math.min(sobrante, deuda.saldo)) ?? 0;
        sobrante = dinero(sobrante - aplicado);
      }
    }
    return sumar(pasos.map((p) => p.resultado()));
  });
  const ultimo = todos.length ? filas.findIndex((fila, i) => i >= ultimoInicio && fila.saldo <= 0.005) : -1;
  return { filas, fin: meses[ultimo] ?? null, saldoInicial };
}

function eventosDesdeInicio(args: Pick<EntradaProyeccionDePagos, 'meses' | 'eventos' | 'inicioPropuesta'>) {
  const inicio = args.meses.filter((m) => args.inicioPropuesta && m < args.inicioPropuesta).length;
  return (args.eventos ?? []).map((evento) => (evento.mes < inicio ? { ...evento, mes: inicio } : evento));
}

function abonosDesdeInicio(
  args: Pick<EntradaProyeccionDePagos, 'meses' | 'inicioPropuesta'>,
  abono: EntradaProyeccionDePagos['abonoExtra'],
) {
  return args.meses.map((mes, i) =>
    args.inicioPropuesta && mes < args.inicioPropuesta ? 0 : typeof abono === 'number' ? abono : (abono[i] ?? 0),
  );
}

export function proyectarPagosDelPlan(args: EntradaProyeccionDePagos) {
  const tarjetas = args.tarjetas ?? [];
  const base = simular(args.meses, args.deudasBase, args.deudasBase, args.orden, [], tarjetas, 0);
  const propuesta = simular(
    args.meses,
    args.deudasPropuesta,
    args.deudasBase,
    args.orden,
    eventosDesdeInicio(args),
    tarjetas,
    abonosDesdeInicio(args, args.abonoExtra),
  );
  return {
    meses: args.meses.map<FilaDePagos>((id, i) => ({ id, base: base.filas[i], propuesta: propuesta.filas[i] })),
    saldoInicialBase: base.saldoInicial,
    saldoInicialPropuesta: propuesta.saldoInicial,
    mesSinDeudaBase: base.fin,
    mesSinDeudaPropuesta: propuesta.fin,
  };
}

export function abonoParaFechaDelPlan(
  args: Omit<EntradaProyeccionDePagos, 'abonoExtra'>,
  fechaMes: string,
): number | null {
  const plazo = args.meses.indexOf(fechaMes.slice(0, 7)) + 1;
  if (!plazo) return null;
  const eventos = eventosDesdeInicio(args);
  const tarjetas = args.tarjetas ?? [];
  if (
    args.deudasPropuesta.some((d) => d.saldo > 0 && (d.desdeMes ?? 0) >= plazo) ||
    eventos.some((p) => p.tipo === 'compra' && p.monto > 0 && p.mes >= plazo) ||
    tarjetas.some(
      (t) =>
        saldoTarjeta(t) > 0 &&
        t.primerMes > args.meses[plazo - 1] &&
        args.deudasPropuesta.some((d) => pertenece(d, claveDeTarjeta(t))),
    )
  )
    return null;
  if (!args.deudasPropuesta.some((d) => d.saldo > 0) && !eventos.some((p) => p.tipo === 'compra' && p.monto > 0))
    return 0;

  const meses = args.meses.slice(0, plazo);
  const evaluar = (monto: number) =>
    simular(
      meses,
      args.deudasPropuesta,
      args.deudasBase,
      args.orden,
      eventos,
      tarjetas,
      abonosDesdeInicio({ ...args, meses }, monto),
    );
  const sinExtra = evaluar(0);
  if (sinExtra.filas.some((fila) => fila.datosIncompletos)) return null;
  if (sinExtra.fin) return 0;

  const alcanza = (monto: number) => evaluar(monto).fin !== null;
  let inferior = 0;
  let superior = Math.max(
    1,
    Math.ceil(
      args.deudasPropuesta.reduce((total, d) => total + positivo(d.saldo), 0) +
        eventos.reduce((total, p) => (p.tipo === 'compra' ? total + positivo(p.monto) : total), 0),
    ),
  );
  if (!Number.isSafeInteger(superior) || !alcanza(superior)) return null;
  while (superior - inferior > 1) {
    const medio = inferior + Math.floor((superior - inferior) / 2);
    if (alcanza(medio)) superior = medio;
    else inferior = medio;
  }
  return superior;
}
