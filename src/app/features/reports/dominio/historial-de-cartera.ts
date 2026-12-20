import { OBLIGATION_DIRECTION, type ApiObligation } from '@core/api/obligations.api';
import { parseMoney, sumBy } from '@core/utils/money';

const PAGO = 4;
const REVERSO = 6;
const MS_DIA = 86_400_000;
type Entrada = NonNullable<ApiObligation['entries']>[number];

export interface CierreDeCartera {
  readonly mes: string;
  readonly fecha: string;
  readonly saldo: number;
  readonly abonado: number;
  readonly reversado: number;
}

export interface HistorialPorPersona {
  readonly clave: string;
  readonly persona: string;
  readonly moneda: string;
  readonly cierres: readonly CierreDeCartera[];
  readonly actividad: readonly { fecha: string; abonado: number; reversado: number }[];
  readonly pagos: number;
  readonly ultimoPago: string | null;
  readonly diasEntrePagos: number | null;
  readonly sinHistorial: number;
}

export function cortesDeCartera(desde: string, hasta: string): readonly { mes: string; fecha: string }[] | null {
  if (desde > hasta) return [];
  const inicio = new Date(desde.slice(0, 7) + '-01T12:00:00Z');
  const fin = new Date(hasta + 'T12:00:00Z');
  if (!Number.isFinite(+inicio) || !Number.isFinite(+fin)) return [];
  const cantidad = (fin.getUTCFullYear() - inicio.getUTCFullYear()) * 12 + fin.getUTCMonth() - inicio.getUTCMonth() + 1;
  if (cantidad > 120) return null;
  return Array.from({ length: cantidad }, (_, i) => {
    const primero = new Date(inicio);
    primero.setUTCMonth(primero.getUTCMonth() + i);
    const mes = primero.toISOString().slice(0, 7);
    primero.setUTCMonth(primero.getUTCMonth() + 1);
    primero.setUTCDate(0);
    const cierre = primero.toISOString().slice(0, 10);
    return { mes, fecha: cierre < hasta ? cierre : hasta };
  });
}

export function historialDeCartera(
  obligaciones: readonly ApiObligation[],
  desde: string,
  hasta: string,
): readonly HistorialPorPersona[] | null {
  const cortes = cortesDeCartera(desde, hasta);
  if (!cortes) return null;
  if (!cortes.length) return [];
  const grupos = new Map<string, ApiObligation[]>();
  for (const deuda of obligaciones) {
    if (deuda.direction !== OBLIGATION_DIRECTION.receivable || deuda.openedOn > hasta) continue;
    const clave = JSON.stringify([deuda.counterparty.id, deuda.currency]);
    const grupo = grupos.get(clave) ?? [];
    grupo.push(deuda);
    grupos.set(clave, grupo);
  }
  return [...grupos]
    .map(([clave, deudas]): HistorialPorPersona => {
      const { currency: moneda, counterparty } = deudas[0];
      const dias = new Map<string, string>();
      const entradas: { entrada: Entrada; pago: boolean; reverso: boolean }[] = [];
      let sinHistorial = 0;
      for (const deuda of deudas) {
        const ids = new Set(deuda.entries?.flatMap((a) => (a.id ? [a.id] : [])));
        if (
          !deuda.entries?.some((a) => a.type === 1 || a.type === 2) ||
          deuda.entries.some(
            (a) =>
              a.principalDelta.currency !== moneda ||
              (!!a.reversalOf && !ids.has(a.reversalOf)) ||
              (!!a.reversedBy && !ids.has(a.reversedBy)),
          )
        ) {
          sinHistorial++;
          continue;
        }
        const pagos = new Set(deuda.entries.filter((a) => a.type === PAGO && !a.reversalOf && a.id).map((a) => a.id));
        const anuladosAlCorte = new Set(
          deuda.entries.filter((a) => a.type === REVERSO && a.date <= hasta).map((a) => a.reversalOf),
        );
        for (const [indice, entrada] of deuda.entries.entries()) {
          if (entrada.date > hasta) continue;
          const pago = entrada.type === PAGO && !entrada.reversalOf;
          const reverso = entrada.type === REVERSO && !!entrada.reversalOf && pagos.has(entrada.reversalOf);
          entradas.push({ entrada, pago, reverso });
          const registro = entrada.movement ?? JSON.stringify([deuda.id, entrada.id ?? indice]);
          if (pago && entrada.date >= desde && !anuladosAlCorte.has(entrada.id)) dias.set(registro, entrada.date);
        }
      }
      entradas.sort((a, b) => a.entrada.date.localeCompare(b.entrada.date));
      let indice = 0;
      let saldo = 0;
      const cierres = cortes.map((corte, posicion) => {
        const empieza = posicion === 0 ? desde : corte.mes + '-01';
        const abonos: number[] = [];
        const reversos: number[] = [];
        const cambios: number[] = [saldo];
        while (indice < entradas.length && entradas[indice].entrada.date <= corte.fecha) {
          const { entrada, pago, reverso } = entradas[indice++];
          const capital = parseMoney(entrada.principalDelta);
          cambios.push(capital);
          if (entrada.date >= empieza && pago) abonos.push(-capital);
          if (entrada.date >= empieza && reverso) reversos.push(capital);
        }
        saldo = sumBy(cambios, (monto) => monto, moneda);
        return {
          ...corte,
          saldo,
          abonado: sumBy(abonos, (monto) => monto, moneda),
          reversado: sumBy(reversos, (monto) => monto, moneda),
        };
      });
      const actividadPorDia = new Map<string, { fecha: string; abonado: number; reversado: number }>();
      for (const { entrada, pago, reverso } of entradas) {
        if (entrada.date < desde || (!pago && !reverso)) continue;
        const dia = actividadPorDia.get(entrada.date) ?? { fecha: entrada.date, abonado: 0, reversado: 0 };
        const capital = parseMoney(entrada.principalDelta);
        if (pago) dia.abonado = sumBy([dia.abonado, -capital], (valor) => valor, moneda);
        if (reverso) dia.reversado = sumBy([dia.reversado, capital], (valor) => valor, moneda);
        actividadPorDia.set(entrada.date, dia);
      }
      const fechas = [...new Set(dias.values())].sort();
      return {
        clave,
        persona: counterparty.name,
        moneda,
        cierres,
        actividad: [...actividadPorDia.values()].reverse(),
        pagos: dias.size,
        ultimoPago: fechas.at(-1) ?? null,
        diasEntrePagos:
          fechas.length < 2
            ? null
            : (Date.parse(fechas.at(-1)!) - Date.parse(fechas[0])) / MS_DIA / (fechas.length - 1),
        sinHistorial,
      };
    })
    .sort(
      (a, b) =>
        a.moneda.localeCompare(b.moneda) ||
        (b.cierres.at(-1)?.saldo ?? 0) - (a.cierres.at(-1)?.saldo ?? 0) ||
        a.persona.localeCompare(b.persona),
    );
}
