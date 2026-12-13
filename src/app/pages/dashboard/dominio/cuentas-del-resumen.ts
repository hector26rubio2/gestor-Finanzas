import { computed, inject } from '@angular/core';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES, type Account } from '@core/state';
import { creditCards } from '@features/accounts/dominio/card-insights';

const CUENTAS_VISIBLES = 4;

export function cupoDisponible<T extends { limit?: number }>(
  tarjetas: readonly T[],
  deudaDe: (tarjeta: T) => number,
): number {
  return tarjetas.reduce((total, tarjeta) => total + Math.max(0, (tarjeta.limit ?? 0) - deudaDe(tarjeta)), 0);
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
  readonly cupo = computed(() => cupoDisponible(this.tarjetas(), (tarjeta) => this.store.deudaDe(tarjeta)));
  readonly hayTarjetas = computed(() => this.tarjetas().length > 0);
  readonly disponibleDePrincipal = computed(() => {
    const tarjeta = this.tarjetaPrincipal();
    return tarjeta ? Math.max(0, (tarjeta.limit ?? 0) - this.store.deudaDe(tarjeta)) : 0;
  });

  saldoDe(cuenta: Account): number {
    return this.store.balance(cuenta);
  }
}
