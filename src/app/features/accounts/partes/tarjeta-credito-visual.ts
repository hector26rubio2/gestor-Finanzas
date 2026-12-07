import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Account, AppStore } from '@core/state';
import { AccountsFachada } from '../accounts-fachada';

const COLORES_DE_TARJETA = ['#1f2a2e', '#0f766e', '#9a3412', '#9f1239', '#1d4ed8', '#3f4a1f'] as const;

export function colorDeTarjeta(tarjeta: Pick<Account, 'id' | 'color'>, posicion: number): string {
  return tarjeta.color || COLORES_DE_TARJETA[posicion % COLORES_DE_TARJETA.length];
}

@Component({
  selector: 'fin-tarjeta-credito',
  host: {
    'data-slot': 'tarjeta-de-credito',
    '[style.--card-color]': 'color()',
    class:
      'relative flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,color-mix(in_srgb,var(--card-color)_92%,#fff),color-mix(in_srgb,var(--card-color)_58%,#000))] p-4 text-start text-white shadow-hero after:pointer-events-none after:absolute after:inset-0 after:bg-[linear-gradient(120deg,color-mix(in_srgb,#fff_16%,transparent)_0%,transparent_45%)]',
    '[class.ring-2]': 'seleccionada()',
    '[class.ring-primary]': 'seleccionada()',
    '[class.ring-offset-2]': 'seleccionada()',
    '[class.ring-offset-background]': 'seleccionada()',
  },
  template: `
    <div class="flex items-start justify-between gap-2">
      <button
        type="button"
        data-slot="tarjeta-seleccionar"
        class="min-h-11 min-w-0 truncate rounded-lg text-start text-sm font-bold after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        [attr.aria-pressed]="seleccionada()"
        (click)="elegir.emit(tarjeta())"
      >
        {{ tarjeta().name }}<span class="sr-only"> · {{ i18n.t('accounts.card.credit') }}</span>
      </button>
      <span class="shrink-0 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">{{
        i18n.t('accounts.card.credit')
      }}</span>
    </div>
    <p class="text-lg font-semibold tracking-[0.14em] tabular-nums">
      {{ tarjeta().lastFour ? '•••• ' + tarjeta().lastFour : tarjeta().name }}
    </p>
    <dl class="grid grid-cols-2 gap-3 text-xs">
      <div class="min-w-0">
        <dt class="opacity-85">{{ i18n.t('accounts.card.debt') }}</dt>
        <dd class="truncate text-sm font-bold tabular-nums">{{ store.money(deuda(), tarjeta().currency) }}</dd>
      </div>
      <div class="min-w-0">
        <dt class="opacity-85">{{ i18n.t('accounts.card.available') }}</dt>
        <dd class="truncate text-sm font-bold tabular-nums">{{ store.money(uso().disponible, tarjeta().currency) }}</dd>
      </div>
    </dl>
    @if (tarjeta().limit) {
      <div class="grid gap-1">
        <div class="h-1.5 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
          <i class="block h-full rounded-full bg-white" [style.width.%]="uso().porcentaje"></i>
        </div>
        <span class="text-xs opacity-90">{{ i18n.t('accounts.card.usageValue', { percent: uso().porcentaje }) }}</span>
      </div>
    }
  `,
})
export class TarjetaCreditoVisualComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly store = inject(AppStore);
  private readonly fachada = inject(AccountsFachada);
  readonly tarjeta = input.required<Account>();
  readonly posicion = input(0);
  readonly elegir = output<Account>();
  protected readonly color = computed(() => colorDeTarjeta(this.tarjeta(), this.posicion()));
  protected readonly deuda = computed(() => this.fachada.deudaDe(this.tarjeta()));
  protected readonly uso = computed(() => this.fachada.usoDe(this.tarjeta()));
  protected readonly seleccionada = computed(() => this.fachada.selectedAccountFilter() === this.tarjeta().id);
}
