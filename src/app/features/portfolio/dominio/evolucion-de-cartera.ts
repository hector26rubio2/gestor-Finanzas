import { INVESTMENT_OPERATION, type ApiInvestmentOperation, type ApiValuation } from '@core/api/investments.api';

export interface HistorialDePosicion {
  operaciones: readonly ApiInvestmentOperation[];
  valorizaciones: readonly ApiValuation[];
}

export interface CorteDeCartera {
  fecha: string;
  aportes: number;
  valor: number | null;
}

function monto(importe: string): number {
  return Math.round(Number(importe) * 100);
}

/** Once cierres de mes y el corte actual; sin puntos previos al primer registro. */
export function fechasDeCorte(hoy: string): string[] {
  const [anio, mes] = hoy.split('-').map(Number);
  return [
    ...Array.from({ length: 11 }, (_, i) => new Date(Date.UTC(anio, mes - 11 + i, 0)).toISOString().slice(0, 10)),
    hoy,
  ];
}

/** Trabaja con una sola moneda y con el historial vigente (sin reversos ni anulaciones). */
export function evolucionDeCartera(
  historiales: readonly HistorialDePosicion[],
  hoy: string,
  moneda: string,
): CorteDeCartera[] {
  const posiciones = historiales.map(({ operaciones, valorizaciones }) => ({
    operaciones: operaciones.filter((op) => !op.reversedBy && op.amount.currency === moneda),
    valorizaciones: [...valorizaciones]
      .filter((v) => !v.voided && v.value.currency === moneda)
      .reverse()
      .sort((a, b) => b.date.localeCompare(a.date)),
  }));
  return fechasDeCorte(hoy).flatMap((fecha) => {
    let activas = 0;
    let aportes = 0;
    let valor = 0;
    let completo = true;
    for (const posicion of posiciones) {
      const operaciones = posicion.operaciones.filter((op) => op.date <= fecha);
      const ultima = posicion.valorizaciones.find((v) => v.date <= fecha);
      if (!operaciones.length && !ultima) continue;
      activas++;
      for (const op of operaciones) {
        if (op.type === INVESTMENT_OPERATION.contribution) aportes += monto(op.amount.amount);
        if (op.type === INVESTMENT_OPERATION.withdrawal) aportes -= monto(op.amount.amount);
      }
      if (ultima) valor += monto(ultima.value.amount);
      else completo = false;
    }
    return activas ? [{ fecha, aportes: aportes / 100, valor: completo ? valor / 100 : null }] : [];
  });
}
