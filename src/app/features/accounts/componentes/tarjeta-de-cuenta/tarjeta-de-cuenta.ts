import { Component, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { formatNumber } from '@core/utils/money';
import { PREFERENCES } from '@core/utils/preferencias';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon/icon';
import type { Account } from '@core/state';
import { AccountsFachada } from '../../accounts.fachada';
import { colorDeCuentaEnUltra, colorDeTarjeta } from '../../dominio/apariencia-de-cuenta';

const FONDO_DE_CUENTA = 'var(--hero-gradient)';

@Component({
  selector: 'fin-cuenta-tarjeta',
  imports: [HlmButton, HlmTooltip, IconComponent],
  host: {
    'data-slot': 'tarjeta-de-cuenta',
    class: 'relative block min-w-0',
    '[class]':
      "accionEnFlujo() ? (detalleConIcono() ? 'grid min-h-40 grid-rows-[minmax(min-content,1fr)_auto] rounded-card shadow-card @container' : compacta() ? 'grid h-40 grid-rows-[minmax(0,1fr)_auto] rounded-card shadow-card' : 'grid h-48 grid-rows-[minmax(0,1fr)_auto] rounded-card shadow-card') : ''",
    '[style.background]': 'accionEnFlujo() ? fondo() : null',
    '[class.ring-2]': 'accionEnFlujo() && seleccionada() === true',
    '[class.ring-ring]': 'accionEnFlujo() && seleccionada() === true',
  },
  template: `
    <button
      type="button"
      class="relative flex w-full min-w-0 flex-col justify-between gap-2 overflow-hidden rounded-card text-start text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      [class]="
        accionEnFlujo() ? (compacta() ? 'min-h-0 gap-1 px-3 pt-2 pb-1' : 'min-h-0 p-4 pb-2') : 'h-48 p-4 shadow-card'
      "
      [class.pb-8]="conDetalle() && !accionEnFlujo()"
      data-slot="seleccionar-tarjeta"
      [hlmTooltip]="tooltipDeSeleccion()"
      (pointerover)="actualizarTooltipDeSeleccion($event)"
      (focus)="restaurarTooltipDeNombre()"
      [style.background]="accionEnFlujo() ? null : fondo()"
      [attr.aria-pressed]="seleccionada()"
      [class.ring-2]="!accionEnFlujo() && seleccionada() === true"
      [class.ring-ring]="!accionEnFlujo() && seleccionada() === true"
      (click)="elegir.emit(cuenta())"
    >
      <span class="flex items-start justify-between gap-2">
        <span
          class="min-w-0 truncate text-xs font-bold tracking-widest uppercase opacity-90"
          [class]="compacta() ? 'text-[12px] tracking-normal' : ''"
          >{{ marcaEnEsquina() ? etiquetaDeTipo() : (conDetalle() && marca()) || etiquetaDeTipo() }}</span
        >
        <span class="flex min-w-0 shrink-0 items-center gap-1">
          @if (marcaEnEsquina() && marca(); as marcaDeLaTarjeta) {
            <span class="rounded-sm bg-black/45 px-1 py-px text-[12px] font-semibold" data-slot="marca-de-tarjeta">
              {{ marcaDeLaTarjeta }}
            </span>
          }
          <span class="rounded-full bg-black/35 px-2 py-0.5 text-xs font-semibold" data-slot="moneda-de-tarjeta">{{
            cuenta().currency
          }}</span>
        </span>
      </span>
      <span
        class="grid min-w-0 gap-1"
        [class]="detalleConIcono() && cuenta().lastFour ? 'grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2' : ''"
      >
        @if (cuenta().lastFour) {
          <em
            class="text-base font-semibold tracking-[0.14em] tabular-nums not-italic"
            [class]="
              detalleConIcono() ? 'col-start-2 row-start-1 text-xs whitespace-nowrap' : compacta() ? 'text-xs' : ''
            "
            >•••• {{ cuenta().lastFour }}</em
          >
        }
        <b
          class="line-clamp-2 text-sm font-bold break-words"
          [class]="detalleConIcono() && cuenta().lastFour ? 'col-start-1 row-start-1' : ''"
          >{{ cuenta().name }}</b
        >
      </span>
      @if (esCredito()) {
        @let textoDeuda = importe(deuda());
        @let textoDisponible = importe(uso().disponible);
        <span class="grid min-w-0 gap-1.5">
          <span class="grid grid-cols-2 gap-3 text-xs" data-slot="cifras-de-credito">
            <span class="grid min-w-0">
              <span class="font-medium opacity-90">{{ i18n.t('accounts.card.debt') }}</span>
              <b
                class="text-sm tabular-nums"
                [class]="
                  detalleConIcono()
                    ? 'whitespace-normal [overflow-wrap:anywhere] text-[clamp(0.75rem,calc((48cqw-1rem)/(var(--digitos)*0.62)),0.875rem)]!'
                    : 'truncate'
                "
                [style.--digitos]="textoDeuda.length"
                data-slot="deuda-en-tarjeta"
                >{{ textoDeuda }}</b
              >
            </span>
            <span class="grid min-w-0">
              <span class="font-medium opacity-90">{{ i18n.t('accounts.card.available') }}</span>
              <b
                class="text-sm tabular-nums"
                [class]="
                  detalleConIcono()
                    ? 'whitespace-normal [overflow-wrap:anywhere] text-[clamp(0.75rem,calc((48cqw-1rem)/(var(--digitos)*0.62)),0.875rem)]!'
                    : 'truncate'
                "
                [style.--digitos]="textoDisponible.length"
                data-slot="disponible-en-tarjeta"
                >{{ textoDisponible }}</b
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
      } @else if (detalleConIcono()) {
        <span class="sr-only">{{ i18n.t('accounts.selected.balance') }} {{ saldoFormateado() }}</span>
      } @else {
        <span class="grid min-w-0 gap-0.5">
          <span class="text-xs opacity-90">{{ i18n.t('accounts.selected.balance') }}</span>
          <b class="truncate text-2xl font-bold tabular-nums">{{ saldoFormateado() }}</b>
        </span>
      }
    </button>
    @if (conDetalle()) {
      <div
        [class]="
          detalleConIcono()
            ? 'grid min-w-0 grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-2 px-3 pb-1 text-white'
            : accionEnFlujo()
              ? 'grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-2 px-3 pb-2 text-white'
              : 'absolute right-3 bottom-1.5'
        "
      >
        @if (accionEnFlujo() && esCredito() && cuenta().limit) {
          <span class="grid min-w-0 gap-1">
            <span class="text-xs leading-none" [class]="compacta() ? 'text-[12px]' : ''">{{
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
        } @else if (detalleConIcono() && !esCredito()) {
          <span class="grid min-w-0 gap-0.5">
            <span class="text-xs opacity-90">{{ i18n.t('accounts.selected.balance') }}</span>
            <b
              class="break-words text-lg leading-tight font-bold tabular-nums"
              data-slot="saldo-en-tarjeta"
              [hlmTooltip]="saldoFormateado()"
              >{{ saldoFormateado() }}</b
            >
          </span>
        }
        @if (detalleConIcono()) {
          <button
            hlmBtn
            variant="ghost"
            size="icon"
            type="button"
            data-slot="ver-detalle-en-tarjeta"
            class="col-start-2 size-11 self-center rounded-lg p-0 text-white hover:bg-white/15! hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            [attr.aria-label]="i18n.t('table.rowDetail', { value: cuenta().name })"
            [hlmTooltip]="i18n.t('table.rowDetail', { value: cuenta().name })"
            (click)="verDetalle.emit(cuenta())"
          >
            <span class="grid size-7 place-items-center rounded-full bg-black/35" aria-hidden="true">
              <fin-icon name="eye" class="[--icon-size:16px]" />
            </span>
          </button>
        } @else {
          <button
            type="button"
            data-slot="ver-detalle-en-tarjeta"
            class="min-h-7 rounded-md bg-black/60 px-2 text-xs font-semibold text-white hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            [class.col-start-2]="accionEnFlujo()"
            [class]="compacta() ? 'pointer-coarse:min-h-11' : ''"
            [attr.aria-label]="i18n.t('table.rowDetail', { value: cuenta().name })"
            (click)="verDetalle.emit(cuenta())"
          >
            {{ i18n.t('table.rowDetail.show') }}
          </button>
        }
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
  readonly compacta = input(false);
  readonly marcaEnEsquina = input(false);
  readonly verDetalle = output<Account>();
  protected readonly detalleConIcono = computed(() => this.compacta() && this.accionEnFlujo());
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
  protected readonly saldoFormateado = computed(() => this.fachada.dinero(this.saldo(), this.cuenta().currency));
  protected readonly deuda = computed(() => this.fachada.deudaDe(this.cuenta()));
  // Un único trigger Spartan en el botón evita dos overlays anidados. El puntero
  // puede leer el importe exacto de cada cifra; el foco siempre describe el nombre.
  private readonly cifraSobrevolada = signal<'deuda' | 'disponible' | null>(null);
  protected readonly tooltipDeSeleccion = computed(() => {
    const cifra = this.cifraSobrevolada();
    if (cifra === 'deuda') return this.fachada.dinero(this.deuda(), this.cuenta().currency);
    if (cifra === 'disponible') return this.fachada.dinero(this.uso().disponible, this.cuenta().currency);
    return this.cuenta().name;
  });

  protected actualizarTooltipDeSeleccion(evento: PointerEvent): void {
    if (evento.pointerType !== 'mouse' && evento.pointerType !== 'pen') return;
    const objetivo = evento.target instanceof Element ? evento.target : null;
    this.cifraSobrevolada.set(
      objetivo?.closest('[data-slot=deuda-en-tarjeta]')
        ? 'deuda'
        : objetivo?.closest('[data-slot=disponible-en-tarjeta]')
          ? 'disponible'
          : null,
    );
  }

  protected restaurarTooltipDeNombre(): void {
    this.cifraSobrevolada.set(null);
  }

  protected importe(valor: number): string {
    const moneda = this.cuenta().currency;
    return this.accionEnFlujo()
      ? formatNumber(valor, moneda, this.preferencias().locale)
      : this.fachada.dinero(valor, moneda);
  }
  protected readonly uso = computed(() => this.fachada.usoDe(this.cuenta()));
}
