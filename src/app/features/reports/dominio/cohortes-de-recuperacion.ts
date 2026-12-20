import { OBLIGATION_DIRECTION, type ApiObligation } from '@core/api/obligations.api';
import { parseMoney, sumBy } from '@core/utils/money';

function mesDe(fecha: string): number {
  return Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;
}

/** Recuperación observada de capital, por mes del desembolso y moneda. Sin extrapolar cohortes jóvenes. */
export function cohortesDeRecuperacion(obligaciones: readonly ApiObligation[], desde: string, hasta: string) {
  const actual = mesDe(hasta);
  const grupos = new Map<string, { mes: string; moneda: string; iniciales: number[]; acumulados: number[][] }>();
  let sinCobertura = 0;
  for (const o of obligaciones) {
    if (o.direction !== OBLIGATION_DIRECTION.receivable || o.openedOn > hasta || o.openedOn < desde) continue;
    const entradas = (o.entries ?? []).filter((a) => a.date <= hasta);
    const desembolsos = entradas.filter((a) => a.type === 1 && parseMoney(a.principalDelta) > 0);
    const inicial = desembolsos[0];
    const pagos = new Set(entradas.filter((e) => e.type === 4 && e.id).map((e) => e.id!));
    if (
      !inicial?.id ||
      desembolsos.length !== 1 ||
      entradas.some(
        (a) =>
          a.principalDelta.currency !== o.currency ||
          a.type === 2 ||
          (a.type === 5 && parseMoney(a.principalDelta) !== 0) ||
          a.reversalOf === inicial.id ||
          (a.type === 6 && parseMoney(a.principalDelta) !== 0 && (!a.reversalOf || !pagos.has(a.reversalOf))),
      )
    ) {
      sinCobertura++;
      continue;
    }
    if (inicial.date < desde || inicial.date > hasta) continue;
    const mes = inicial.date.slice(0, 7);
    const inicio = mesDe(inicial.date);
    const clave = JSON.stringify([o.currency, mes]);
    const grupo = grupos.get(clave) ?? {
      mes,
      moneda: o.currency,
      iniciales: [],
      acumulados: Array.from({ length: Math.min(12, actual - inicio + 1) }, (): number[] => []),
    };
    grupo.iniciales.push(parseMoney(inicial.principalDelta));
    for (const a of entradas) {
      if (a.type !== 4 && !(a.type === 6 && a.reversalOf && pagos.has(a.reversalOf))) continue;
      const offset = mesDe(a.date) - inicio;
      if (offset >= 0 && offset < grupo.acumulados.length) grupo.acumulados[offset].push(-parseMoney(a.principalDelta));
    }
    grupos.set(clave, grupo);
  }
  const filas = [...grupos.values()]
    .map(({ mes, moneda, iniciales, acumulados }) => {
      const capital = sumBy(iniciales, (m) => m, moneda);
      let recuperado = 0;
      return {
        mes,
        moneda,
        capital,
        valores: acumulados.map((periodo) => {
          recuperado = sumBy([recuperado, ...periodo], (m) => m, moneda);
          return { recuperado, porcentaje: (recuperado / capital) * 100 };
        }),
      };
    })
    .sort((a, b) => a.moneda.localeCompare(b.moneda) || a.mes.localeCompare(b.mes));
  return { filas, sinCobertura };
}
