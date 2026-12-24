import { monthRange } from '@core/utils/dates';

export { monthRange };
export interface ApiPage<T> {
  items: readonly T[];
  page: number;
  size: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface ApiMovementTotals {
  activeCount?: number;
  income: ApiMoney;
  expense: ApiMoney;
  net: ApiMoney;
  cashIn?: ApiMoney | null;
  cashOut?: ApiMoney | null;
  cashNet?: ApiMoney | null;
}

export interface ApiMovementPage<T> {
  items: readonly T[];
  page: number;
  size: number;
  total: number | null;
  totalPages: number;
  hasNext: boolean;
  nextCursor?: string | null;
  totals?: ApiMovementTotals | null;
}

export interface MovementQuery {
  page: number;
  pageSize: number;
  after?: string;
  period?: string;
  accountId?: string;
  search?: string;
  direction?: 0 | 1;
  filter?: Readonly<Record<string, unknown>>;
}

export interface ApiMoney {
  amount: string;
  currency: string;
}

export interface ApiLinkRef {
  id: string;
  name: string;
}

export interface ApiConvertedMoney {
  original: ApiMoney;
  base: ApiMoney;
  rate: string;
  rateAsOf: string;
}

const PERIODO_DE_RANGO = /^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/;

export function periodRange(period: string): { start: string; end: string } {
  const rango = PERIODO_DE_RANGO.exec(period);
  return rango ? { start: rango[1], end: rango[2] } : monthRange(period);
}
