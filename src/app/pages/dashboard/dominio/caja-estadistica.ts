import { addMonthsToIso } from '@core/utils/dates';
import { sumBy } from '@core/utils/money';

interface MovimientoDeCaja {
  readonly id: string;
  readonly date: string;
  readonly accountId: string;
  readonly amount: number;
  readonly status: 'confirmed' | 'pending';
}

export function rangoDeCaja(hoy: string, meses: number) {
  const primero = hoy.slice(0, 7) + '-01';
  const previo = new Date(primero + 'T00:00:00Z');
  previo.setUTCDate(0);
  return { start: addMonthsToIso(primero, -meses), end: previo.toISOString().slice(0, 10) };
}

export function cajaPorMes(
  movimientos: readonly MovimientoDeCaja[],
  cuentas: ReadonlySet<string>,
  aperturas: ReadonlySet<string>,
  hoy: string,
  cantidad: number,
  moneda: string,
  coberturaCompleta: boolean,
) {
  if (!coberturaCompleta) return null;
  const { start, end } = rangoDeCaja(hoy, cantidad);
  const reales = movimientos.filter(
    (m) =>
      m.status === 'confirmed' &&
      cuentas.has(m.accountId) &&
      !aperturas.has(m.id) &&
      m.date >= start &&
      m.date <= end &&
      Number.isFinite(m.amount) &&
      m.amount !== 0,
  );
  if (!reales.length) return [];
  return Array.from({ length: cantidad }, (_, i) => {
    const mes = addMonthsToIso(start, i).slice(0, 7);
    const delMes = reales.filter((m) => m.date.startsWith(mes + '-'));
    const entradas = sumBy(delMes, (m) => Math.max(0, m.amount), moneda);
    const salidas = sumBy(delMes, (m) => Math.max(0, -m.amount), moneda);
    return { mes, entradas, salidas, neto: sumBy([entradas, -salidas], (v) => v, moneda) };
  });
}

export function estimarCaja(observados: readonly { neto: number }[], saldo: number | null, hoy: string, meses: number) {
  if (saldo === null || !Number.isFinite(saldo) || observados.length < 2) return [];
  const promedio = observados.reduce((total, mes) => total + mes.neto, 0) / observados.length;
  const [anio, mes, dia] = hoy.split('-').map(Number);
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const fraccion = (dias - dia) / dias;
  const primero = hoy.slice(0, 7) + '-01';
  return Array.from({ length: meses }, (_, i) => ({
    mes: addMonthsToIso(primero, i).slice(0, 7),
    estimado: saldo + promedio * (fraccion + i),
  }));
}

/** Percentiles de escenarios que remuestrean meses cerrados. No son una garantía ni un intervalo calibrado. */
export function bandaEmpiricaDeCaja(
  observados: readonly { neto: number }[],
  saldo: number | null,
  hoy: string,
  meses: number,
) {
  if (
    saldo === null ||
    !Number.isFinite(saldo) ||
    observados.length < 12 ||
    observados.some((m) => !Number.isFinite(m.neto)) ||
    observados.every((m) => m.neto === observados[0].neto)
  )
    return [];
  const horizonte = estimarCaja(observados, saldo, hoy, meses);
  const [anio, mes, dia] = hoy.split('-').map(Number);
  const dias = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const restante = (dias - dia) / dias;
  const trayectorias: number[][] = horizonte.map(() => []);
  let estado = 12345;
  const mesAlAzar = () => {
    estado = (Math.imul(1664525, estado) + 1013904223) >>> 0;
    return observados[Math.floor((estado / 4294967296) * observados.length)].neto;
  };
  for (let i = 0; i < 1000; i++) {
    let flujo = saldo;
    for (const [j, valores] of trayectorias.entries()) {
      flujo += mesAlAzar() * (j === 0 ? restante : 1);
      valores.push(flujo);
    }
  }
  return horizonte.map(({ mes }, i) => {
    const ordenados = trayectorias[i].sort((a, b) => a - b);
    return { mes, inferior: ordenados[99], superior: ordenados[899] };
  });
}
