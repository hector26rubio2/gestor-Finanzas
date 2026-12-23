import { computed, inject } from '@angular/core';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, type Account } from '@core/state';
import { creditCards } from '@features/accounts/dominio/card-insights';
import { sumBy } from '@core/utils/money';

const CUENTAS_VISIBLES = 4;

export function cupoDisponible<T extends { limit?: number }>(
  tarjetas: readonly T[],
  deudaDe: (tarjeta: T) => number,
): number {
  return tarjetas.reduce((total, tarjeta) => total + Math.max(0, (tarjeta.limit ?? 0) - deudaDe(tarjeta)), 0);
}

export function resumirTarjetasPorMoneda<T extends { currency: string; limit?: number }>(
  tarjetas: readonly T[],
  deudaDe: (tarjeta: T) => number,
): readonly { moneda: string; deuda: number; cupo: number }[] {
  const porMoneda = new Map<string, T[]>();
  for (const tarjeta of tarjetas) {
    const grupo = porMoneda.get(tarjeta.currency) ?? [];
    grupo.push(tarjeta);
    porMoneda.set(tarjeta.currency, grupo);
  }
  return [...porMoneda.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([moneda, grupo]) => ({
      moneda,
      deuda: sumBy(grupo, deudaDe, moneda),
      cupo: cupoDisponible(grupo, deudaDe),
    }));
}
export class CuentasDelResumen {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);

  readonly visible = computed(() => this.caps.allows(P.cuentas.ver));
  private readonly tarjetas = computed(() => creditCards(this.store.data().accounts));
  readonly tarjetaPrincipal = computed(() => this.tarjetas()[0] ?? null);
  readonly cuentas = computed(() =>
    this.store
      .data()
      .accounts.filter((cuenta) => cuenta.type !== 'credit')
      .slice(0, CUENTAS_VISIBLES),
  );
  readonly deudaTotal = computed(() => this.store.debt());
  readonly monedaBase = this.store.baseCurrency;
  private readonly resumenPorMoneda = computed(() =>
    resumirTarjetasPorMoneda(this.tarjetas(), (t) => this.store.deudaDe(t)),
  );
  readonly cupo = computed(
    () => this.resumenPorMoneda().find((resumen) => resumen.moneda === this.monedaBase())?.cupo ?? 0,
  );
  readonly otrasMonedas = computed(() =>
    this.resumenPorMoneda().filter((resumen) => resumen.moneda !== this.monedaBase()),
  );
  readonly hayTarjetas = computed(() => this.tarjetas().length > 0);
  readonly disponibleDePrincipal = computed(() => {
    const tarjeta = this.tarjetaPrincipal();
    return tarjeta ? Math.max(0, (tarjeta.limit ?? 0) - this.store.deudaDe(tarjeta)) : 0;
  });

  saldoDe(cuenta: Account): number {
    return this.store.balance(cuenta);
  }
}
