import type { ApiMovement } from '@core/api';
import type { Movement } from '@core/state';
import { parseMoney } from '@core/utils';
import { CashFlow } from '@core/utils/movement-kinds';

/** Keep statement ledgers native. A split payment only reduces the currencies it explicitly settles. */
export function movimientosNativosDeTarjeta(fila: ApiMovement, movimiento: Movement): Movement[] {
  const original = fila.amount.original;
  const signo = Math.sign(movimiento.amount);
  if (!signo || fila.flow === CashFlow.none || movimiento.anulado) return [];
  if (signo > 0 && fila.allocation?.length) {
    const grupos = new Map<string, NonNullable<Movement['desglose']>>();
    for (const parte of fila.allocation) {
      const moneda = parte.amount.currency;
      grupos.set(moneda, [...(grupos.get(moneda) ?? []), { concepto: parte.bucket, monto: parseMoney(parte.amount) }]);
    }
    return [...grupos].map(([moneda, desglose]) => ({
      ...movimiento,
      originalCurrency: moneda,
      amount: desglose.reduce((suma, parte) => suma + parte.monto, 0),
      desglose,
    }));
  }
  return [
    { ...movimiento, originalCurrency: original.currency, amount: signo * parseMoney(original), desglose: undefined },
  ];
}
