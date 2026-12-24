import type { Account } from '@core/modelo/view-model';

export interface ModeloConImpacto {
  id?: string;
  kind: string;
  operationType: string;
  amount: number | string;
  accountId: string;
  targetId: string;
}

export interface ImpactoEnCuenta {
  readonly cuenta: Account;
  readonly cambio: number;
  readonly saldo: number;
  readonly esDeuda: boolean;
}

export function impactoEnCuentas(
  modelo: ModeloConImpacto,
  cuentaPorId: (id: string) => Account | undefined,
  saldoDe: (cuenta: Account) => number,
): readonly ImpactoEnCuenta[] {
  const importe = Number(modelo.amount);
  const origen = cuentaPorId(modelo.accountId);
  if (modelo.id || !origen || origen.dualCurrency || !Number.isFinite(importe) || importe <= 0) return [];

  const fila = (cuenta: Account, cambio: number): ImpactoEnCuenta => {
    const saldo = saldoDe(cuenta) + cambio;
    return { cuenta, cambio, saldo, esDeuda: cuenta.type === 'credit' && saldo < 0 };
  };

  if (modelo.operationType === 'normal') return [fila(origen, modelo.kind === 'income' ? importe : -importe)];
  if (modelo.operationType !== 'transfer') return [];
  const destino = cuentaPorId(modelo.targetId);
  if (!destino || destino.currency !== origen.currency) return [];
  return [fila(origen, -importe), fila(destino, importe)];
}
