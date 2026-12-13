import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { creditCards } from '@features/accounts/dominio/card-insights';
import { IconComponent } from '@ui/icon';

const CUENTAS_VISIBLES = 4;

export function cupoDisponible<T extends { limit?: number }>(
  tarjetas: readonly T[],
  deudaDe: (tarjeta: T) => number,
): number {
  return tarjetas.reduce((total, tarjeta) => total + Math.max(0, (tarjeta.limit ?? 0) - deudaDe(tarjeta)), 0);
}

@Component({
  selector: 'fin-resumen-cuentas',
  imports: [HlmCard, IconComponent, RouterLink],
  templateUrl: './cuentas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenCuentasComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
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
}
