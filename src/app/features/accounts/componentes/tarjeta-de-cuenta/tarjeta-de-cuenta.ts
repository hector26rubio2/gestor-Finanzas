import { Component, computed, inject, input, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { formatNumber } from '@core/utils/money';
import { PREFERENCES } from '@core/utils/preferencias';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import type { Account } from '@core/state';
import { AccountsFachada } from '../../accounts.fachada';
import { colorDeCuentaEnUltra, colorDeTarjeta } from '../../dominio/apariencia-de-cuenta';

const FONDO_DE_CUENTA = 'var(--hero-gradient)';

@Component({
  selector: 'fin-cuenta-tarjeta',
  imports: [HlmTooltip],
  host: {
    'data-slot': 'tarjeta-de-cuenta',
    class: 'relative block min-w-0',
    '[class]': "accionEnFlujo() ? 'grid h-48 grid-rows-[minmax(0,1fr)_auto] rounded-card shadow-card' : ''",
    '[style.background]': 'accionEnFlujo() ? fondo() : null',
    '[class.ring-2]': 'accionEnFlujo() && seleccionada() === true',
    '[class.ring-ring]': 'accionEnFlujo() && seleccionada() === true',
  },
  template: `
    <button
      type="button"
      class="relative flex w-full min-w-0 flex-col justify-between gap-2 overflow-hidden rounded-card p-4 text-start text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      [class]="accionEnFlujo() ? 'min-h-0 pb-2' : 'h-48 shadow-card'"
      [class.pb-8]="conDetalle() && !accionEnFlujo()"
      data-slot="seleccionar-tarjeta"
      [style.background]="accionEnFlujo() ? null : fondo()"
      [attr.aria-pressed]="seleccionada()"
      [class.ring-2]="!accionEnFlujo() && seleccionada() === true"
      [class.ring-ring]="!accionEnFlujo() && seleccionada() === true"
      (click)="elegir.emit(cuenta())"
    >
      <span class="flex items-start justify-between gap-2">
        <span class="min-w-0 truncate text-xs font-bold tracking-widest uppercase opacity-90">{{
          (conDetalle() && marca()) || etiquetaDeTipo()
        }}</span>
        <span class="shrink-0 rounded-full bg-black/35 px-2 py-0.5 text-xs font-semibold">{{ cuenta().currency }}</span>
      </span>
      <span class="grid min-w-0 gap-1">
        @if (cuenta().lastFour) {
          <em class="text-base font-semibold tracking-[0.14em] tabular-nums not-italic"
            >•••• {{ cuenta().lastFour }}</em
          >
        }
        <b class="line-clamp-2 text-sm font-bold break-words">{{ cuenta().name }}</b>
      </span>
      @if (esCredito()) {
        <span class="grid min-w-0 gap-1.5">
          <span class="grid grid-cols-2 gap-3 text-xs">
            <span class="grid min-w-0">
              <span class="font-medium opacity-90">{{ i18n.t('accounts.card.debt') }}</span>
              <b
                class="truncate text-sm tabular-nums"
                data-slot="deuda-en-tarjeta"
                [hlmTooltip]="fachada.dinero(deuda(), cuenta().currency)"
                >{{ importe(deuda()) }}</b
              >
            </span>
            <span class="grid min-w-0">
              <span class="font-medium opacity-90">{{ i18n.t('accounts.card.available') }}</span>
              <b
                class="truncate text-sm tabular-nums"
                data-slot="disponible-en-tarjeta"
                [hlmTooltip]="fachada.dinero(uso().disponible, cuenta().currency)"
                >{{ importe(uso().disponible) }}</b
              >
            </span>
          </span>
          @if (cuenta().limit && !accionEnFlujo()) {
            <span class="grid gap-1">
              <span
                class="h-1.5 overflow-hidden rounded-full bg-white/25"
                data-slot="uso-de-credito"
                aria-hidden="true"
              >
                <i class="block h-full rounded-full bg-white" [style.width.%]="uso().porcentaje"></i>
              </span>
              <span class="text-xs">{{ i18n.t('accounts.card.usageValue', { percent: uso().porcentaje }) }}</span>
            </span>
          }
        </span>
      } @else {
        <span class="grid min-w-0 gap-0.5">
          <span class="text-xs opacity-90">{{ i18n.t('accounts.selected.balance') }}</span>
          <b class="truncate text-2xl font-bold tabular-nums">{{ fachada.dinero(saldo(), cuenta().currency) }}</b>
        </span>
      }
    </button>
    @if (conDetalle()) {
      <div
        [class]="
          accionEnFlujo()
            ? 'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 px-3 pb-2 text-white'
            : 'absolute right-3 bottom-1.5'
        "
      >
        @if (accionEnFlujo() && esCredito() && cuenta().limit) {
          <span class="grid min-w-0 gap-1">
            <span class="text-xs leading-none">{{
              i18n.t('accounts.card.usageValue', { percent: uso().porcentaje })
            }}</span>
            <span
              class="block h-1.5 min-w-0 overflow-hidden rounded-full bg-white/25"
              data-slot="uso-de-credito"
              aria-hidden="true"
            >
              <i class="block h-full rounded-full bg-white" [style.width.%]="uso().porcentaje"></i>
            </span>
          </span>
        }
        <button
          type="button"
          data-slot="ver-detalle-en-tarjeta"
          class="min-h-7 rounded-md bg-black/60 px-2 text-xs font-semibold text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          [class.col-start-2]="accionEnFlujo()"
          [attr.aria-label]="i18n.t('table.rowDetail', { value: cuenta().name })"
          (click)="verDetalle.emit(cuenta())"
        >
          {{ i18n.t('table.rowDetail.show') }}
        </button>
      </div>
    }
  `,
})
export class TarjetaDeCuentaComponent {
  protected readonly i18n = inject(I18nService);
  private readonly fachada = inject(AccountsFachada);
  private readonly preferencias = inject(PREFERENCES);
  readonly cuenta = input.required<Account>();
  readonly posicion = input(0);
  readonly seleccionada = input<boolean | null>(null);
  readonly elegir = output<Account>();
  readonly conDetalle = input(false);
  readonly accionEnFlujo = input(false);
  readonly verDetalle = output<Account>();
  protected readonly esCredito = computed(() => this.cuenta().type === 'credit');
  protected readonly marca = computed(() => {
    const nombre = this.cuenta().name;
    if (/\bvisa\b/i.test(nombre)) return 'Visa';
    if (/\bmaster\s?card\b/i.test(nombre)) return 'Mastercard';
    return null;
  });
  protected readonly fondo = computed(() => {
    const cuenta = this.cuenta();
    if (this.conDetalle()) return colorDeCuentaEnUltra(cuenta);
    return this.esCredito() ? colorDeTarjeta(cuenta, this.posicion()) : (cuenta.color ?? FONDO_DE_CUENTA);
  });
  protected readonly etiquetaDeTipo = computed(() =>
    this.i18n.t(this.esCredito() ? 'accounts.card.credit' : 'form.account.type.' + this.cuenta().type),
  );
  protected readonly saldo = computed(() => this.fachada.saldoDe(this.cuenta()));
  protected readonly deuda = computed(() => this.fachada.deudaDe(this.cuenta()));
  protected importe(valor: number): string {
    const moneda = this.cuenta().currency;
    return this.accionEnFlujo()
      ? formatNumber(valor, moneda, this.preferencias().locale)
      : this.fachada.dinero(valor, moneda);
  }
  protected readonly uso = computed(() => this.fachada.usoDe(this.cuenta()));
}
