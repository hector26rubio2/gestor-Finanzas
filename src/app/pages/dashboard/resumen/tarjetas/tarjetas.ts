import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { IconComponent } from '@ui/icon';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { type TarjetaPorPagar, fechaCorta, tarjetasPorPagar } from '../resumen-visuales';

const TARJETAS_VISIBLES = 5;

@Component({
  selector: 'fin-resumen-tarjetas',
  imports: [HlmButton, HlmCard, IconComponent, RouterLink, SaldoNoConfirmadoComponent],
  templateUrl: './tarjetas.html',
  host: { class: 'grid min-w-0' },
})
export class ResumenTarjetasComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);

  readonly puedeVerCuentas = computed(() => this.caps.allows(P.cuentas.ver));
  private readonly filas = computed(() =>
    tarjetasPorPagar(this.store.data().accounts, (cuenta) => this.store.deudaDe(cuenta), this.store.hoy()),
  );
  readonly visibles = computed(() => this.filas().slice(0, TARJETAS_VISIBLES));
  readonly ocultas = computed(() => Math.max(0, this.filas().length - TARJETAS_VISIBLES));

  vencimiento(fila: TarjetaPorPagar): string {
    if (fila.fecha === null) return this.i18n.t('summary.cards.noDueDay');
    if (fila.dias === 0) return this.i18n.t('summary.cards.dueToday');
    return this.i18n.t('summary.cards.due', {
      date: fechaCorta(fila.fecha, this.store.preferences().locale),
      days: fila.dias ?? 0,
    });
  }
}
