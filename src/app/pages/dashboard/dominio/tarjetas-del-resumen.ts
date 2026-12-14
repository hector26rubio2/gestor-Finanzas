import { computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { type TarjetaPorPagar, fechaCorta, tarjetasPorPagar } from './resumen-visuales';

export class TarjetasDelResumen {
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);

  readonly puedeVerCuentas = computed(() => this.caps.allows(P.cuentas.ver));
  readonly filas = computed(() =>
    tarjetasPorPagar(this.store.data().accounts, (cuenta) => this.store.deudaDe(cuenta), this.store.hoy()),
  );

  vencimiento(fila: TarjetaPorPagar): string {
    if (fila.fecha === null) return this.i18n.t('summary.cards.noDueDay');
    if (fila.dias === 0) return this.i18n.t('summary.cards.dueToday');
    return this.i18n.t('summary.cards.due', {
      date: fechaCorta(fila.fecha, this.store.preferences().locale),
      days: fila.dias ?? 0,
    });
  }
}
