import { Movement, esGasto } from '@core/state';
import { principalesCategoriasDeGasto } from './filtros-de-lista';

export interface LongestInstallmentDebt {
  description: string;
  remaining: number;
  total: number;
}

export interface TopSpendingCategory {
  category: string;
  amount: number;
}

const isPlainExpense = esGasto;

export function recurringExpenseCount(movements: readonly Movement[]): number {
  return movements.filter((movement) => isPlainExpense(movement) && !movement.anulado && movement.recurring).length;
}

export function longestInstallmentDebt(movements: readonly Movement[]): LongestInstallmentDebt | null {
  const latestByPurchase = new Map<string, Movement>();
  for (const movement of movements) {
    const total = movement.installmentTotal ?? 0;
    if (movement.anulado || total <= 1 || movement.installmentCurrent === undefined) continue;
    const key = `${movement.accountId}|${movement.description}|${total}`;
    const known = latestByPurchase.get(key);
    if (!known || (movement.installmentCurrent ?? 0) > (known.installmentCurrent ?? 0))
      latestByPurchase.set(key, movement);
  }
  const debts = [...latestByPurchase.values()]
    .map((movement) => ({
      description: movement.description,
      total: movement.installmentTotal!,
      remaining: movement.installmentTotal! - (movement.paidInstallments ?? movement.installmentCurrent!),
    }))
    .filter((debt) => debt.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining);
  return debts[0] ?? null;
}

export function topSpendingCategory(movements: readonly Movement[]): TopSpendingCategory | null {
  const [top] = principalesCategoriasDeGasto(movements, 1);
  return top ? { category: top.category, amount: top.amount } : null;
}
