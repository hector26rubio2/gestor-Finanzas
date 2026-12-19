import { proyectarInversion } from '../../../shared/proyecciones/escenarios';
import type { MetaDeReparto } from './bolsa-mensual';

export type MesDeProyeccionDeMeta = Readonly<{ id: string; flujo: number }>;

interface OpcionesDeCajaDeLaMeta {
  colchon: number;
  desdeMes?: string;
  /** Metas de mayor prioridad ya configuradas. No repetir aquí el objetivo de este escenario. */
  metas?: readonly MetaDeReparto[];
}

export interface OpcionesDeAhorro extends OpcionesDeCajaDeLaMeta {
  objetivo: number;
  aporteMensual: number;
  /** Dinero de caja ya reservado a esta meta, no patrimonio ni ahorro adicional a la caja inicial. */
  ahorradoInicial?: number;
  mesObjetivo?: string;
  /** Si se indica, simula usar la meta una sola vez, solo si alcanza en esa fecha. */
  mesDeUso?: string;
}

export interface OpcionesDeCdt extends OpcionesDeCajaDeLaMeta {
  capital: number;
  /** Tasa efectiva anual expresada como porcentaje; rendimiento bruto simulado. */
  tasaAnual: number;
  plazoMeses: number;
  /** Sin fecha, se constituye en el primer mes con caja libre suficiente. */
  mesConstitucion?: string;
}

const centavos = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) : 0);
const positivo = (n: number) => Math.max(0, centavos(n));
const pesos = (n: number) => n / 100;

function numeroDeMes(mes: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) throw new RangeError('El mes debe estar en formato YYYY-MM');
  const [anio, numero] = mes.split('-').map(Number);
  return anio * 12 + numero - 1;
}

function sumarMeses(mes: string, cantidad: number) {
  const indice = numeroDeMes(mes) + cantidad;
  const anio = Math.floor(indice / 12);
  return String(anio).padStart(4, '0') + '-' + String((indice % 12) + 1).padStart(2, '0');
}

function cajaDeMeta(inicial: number, opciones: OpcionesDeCajaDeLaMeta) {
  let caja = centavos(inicial);
  const colchon = positivo(opciones.colchon);
  const otrasMetas = [...new Map((opciones.metas ?? []).map((meta) => [meta.id, meta])).values()];
  const reservas = new Map<string, number>();
  const usadas = new Set<string>();
  const margen = (reservaPropia = 0) =>
    caja - colchon - reservaPropia - [...reservas.values()].reduce((a, b) => a + b, 0);
  const libre = (reservaPropia = 0) => Math.max(0, margen(reservaPropia));
  let mesAnterior: number | null = null;

  return {
    abrirMes({ id, flujo }: MesDeProyeccionDeMeta, reservaPropia = 0) {
      const mes = numeroDeMes(id);
      if (mesAnterior !== null && mes <= mesAnterior)
        throw new RangeError('Los meses deben estar ordenados y ser únicos');
      mesAnterior = mes;
      const flujoMes = centavos(flujo);
      caja += flujoMes;
      if (opciones.desdeMes && id < opciones.desdeMes) return 0;
      let bolsa = Math.min(Math.max(0, flujoMes), libre(reservaPropia));
      for (const meta of otrasMetas) {
        if (usadas.has(meta.id) || (meta.mesDeUso && id > meta.mesDeUso)) continue;
        const reservado = reservas.get(meta.id) ?? 0;
        const aporte = Math.min(Math.max(0, positivo(meta.objetivo) - reservado), positivo(meta.aporte), bolsa);
        reservas.set(meta.id, reservado + aporte);
        bolsa -= aporte;
      }
      for (const meta of otrasMetas) {
        const objetivo = positivo(meta.objetivo);
        // Usar una reserva ya completa no consume de nuevo el sobrante ni el espacio libre.
        if (
          meta.mesDeUso !== id ||
          usadas.has(meta.id) ||
          (reservas.get(meta.id) ?? 0) < objetivo ||
          margen(reservaPropia) < 0
        )
          continue;
        caja -= objetivo;
        reservas.delete(meta.id);
        usadas.add(meta.id);
      }
      return Math.min(bolsa, libre(reservaPropia));
    },
    mover: (monto: number) => {
      caja += monto;
    },
    saldo: () => caja,
    libre,
    efectivoParaMeta: (reservado: number) => Math.min(reservado, libre()),
  };
}

/** Proyecta ahorro financiado con el sobrante mensual, sin convertir reservas en gastos. */
export function proyectarMetaDeAhorro(
  disponibleInicial: number,
  meses: readonly MesDeProyeccionDeMeta[],
  opciones: OpcionesDeAhorro,
) {
  const objetivo = positivo(opciones.objetivo);
  const aporteMensual = positivo(opciones.aporteMensual);
  const caja = cajaDeMeta(disponibleInicial, opciones);
  let acumulado = Math.min(objetivo, positivo(opciones.ahorradoInicial ?? 0), positivo(disponibleInicial));
  const ahorroInicial = acumulado;
  let mesAlcanzado: string | null = null;
  let mesDeUso: string | null = null;
  let faltanteEnFecha: number | null = null;

  const puntos = meses.map((mes) => {
    const bolsa = caja.abrirMes(mes, mesDeUso ? 0 : acumulado);
    const aporte = mesDeUso ? 0 : Math.min(objetivo - acumulado, aporteMensual, bolsa);
    acumulado += aporte;
    const disponibleParaMeta = mesDeUso ? acumulado : caja.efectivoParaMeta(acumulado);
    const faltante = objetivo - disponibleParaMeta;
    if (objetivo > 0 && faltante === 0) mesAlcanzado ??= mes.id;
    if (mes.id === opciones.mesObjetivo) faltanteEnFecha = pesos(faltante);

    let uso = 0;
    if (objetivo > 0 && mes.id === opciones.mesDeUso && faltante === 0) {
      uso = objetivo;
      caja.mover(-uso);
      mesDeUso = mes.id;
    }
    const reservado = mesDeUso ? 0 : acumulado;
    return {
      id: mes.id,
      aporte: pesos(aporte),
      acumulado: pesos(acumulado),
      reservado: pesos(reservado),
      uso: pesos(uso),
      faltante: pesos(faltante),
      caja: pesos(caja.saldo()),
      cajaLibre: pesos(caja.libre(reservado)),
    };
  });

  return {
    objetivo: pesos(objetivo),
    ahorroInicial: pesos(ahorroInicial),
    mesAlcanzado: mesAlcanzado as string | null,
    mesDeUso: mesDeUso as string | null,
    faltanteEnFecha: faltanteEnFecha as number | null,
    faltante: puntos.at(-1)?.faltante ?? pesos(objetivo - ahorroInicial),
    puntos,
  };
}

/** Simula una única constitución y una única liquidación. Antes del vencimiento el CDT no es caja. */
export function proyectarCdt(
  disponibleInicial: number,
  meses: readonly MesDeProyeccionDeMeta[],
  opciones: OpcionesDeCdt,
) {
  const capital = positivo(opciones.capital);
  const plazo = opciones.plazoMeses;
  const valida =
    Number.isInteger(plazo) &&
    plazo > 0 &&
    plazo <= 600 &&
    Number.isFinite(opciones.tasaAnual) &&
    opciones.tasaAnual >= 0 &&
    Number.isSafeInteger(capital);
  const inversion = valida && capital > 0 ? proyectarInversion(pesos(capital), 0, opciones.tasaAnual, plazo) : null;
  const valorAlVencimiento = inversion?.valorFinal ?? null;
  const rendimiento = inversion?.rendimiento ?? null;
  const caja = cajaDeMeta(disponibleInicial, opciones);
  let mesConstitucion: string | null = null;
  let mesVencimiento: string | null = null;
  let faltante = capital - Math.min(capital, caja.libre());
  let liquidado = false;

  const puntos = meses.map((mes) => {
    let restituido = 0;
    if (!liquidado && mesVencimiento && mes.id >= mesVencimiento && valorAlVencimiento !== null) {
      restituido = centavos(valorAlVencimiento);
      caja.mover(restituido);
      liquidado = true;
    }
    caja.abrirMes(mes);
    let aporte = 0;
    if (
      !mesConstitucion &&
      capital > 0 &&
      (!opciones.desdeMes || mes.id >= opciones.desdeMes) &&
      (!opciones.mesConstitucion || opciones.mesConstitucion === mes.id)
    ) {
      faltante = Math.max(0, capital - caja.libre());
      if (
        faltante === 0 &&
        inversion &&
        valorAlVencimiento !== null &&
        Number.isSafeInteger(centavos(valorAlVencimiento)) &&
        Number.isFinite(valorAlVencimiento)
      ) {
        aporte = capital;
        caja.mover(-aporte);
        mesConstitucion = mes.id;
        mesVencimiento = sumarMeses(mes.id, plazo);
      }
    }
    const transcurridos = mesConstitucion ? numeroDeMes(mes.id) - numeroDeMes(mesConstitucion) : 0;
    const valorContratado =
      inversion && mesConstitucion ? (inversion.puntos.at(Math.min(plazo, transcurridos))?.valor ?? 0) : 0;
    const bloqueado = mesConstitucion !== null && !liquidado;
    return {
      id: mes.id,
      aporte: pesos(aporte),
      restituido: pesos(restituido),
      caja: pesos(caja.saldo()),
      cajaLibre: pesos(caja.libre()),
      capitalInvertido: bloqueado ? pesos(capital) : 0,
      valorInvertido: bloqueado ? valorContratado : 0,
      valorContratado,
    };
  });

  return {
    mesConstitucion: mesConstitucion as string | null,
    mesVencimiento: mesVencimiento as string | null,
    capital: pesos(capital),
    rendimiento: mesConstitucion ? rendimiento : null,
    valorAlVencimiento: mesConstitucion ? valorAlVencimiento : null,
    faltante: pesos(faltante),
    supuestoValido:
      valida &&
      (!inversion || (Number.isFinite(valorAlVencimiento) && Number.isSafeInteger(centavos(valorAlVencimiento ?? 0)))),
    puntos,
  };
}
