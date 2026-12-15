import { Component, computed, inject, input, model } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { CIFRA_OCULTA } from '@ui/tarjeta-destacada';

@Component({
  selector: 'fin-inicio-tableta-saldo',
  imports: [IconComponent],
  host: {
    class: '@container relative block min-w-0 overflow-hidden rounded-card bg-hero p-6 text-white shadow-hero',
    'data-slot': 'saldo-tableta',
  },
  template: `
    <div
      class="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10"
      aria-hidden="true"
    ></div>
    <div class="pointer-events-none absolute top-14 -right-4 size-32 rounded-full bg-white/10" aria-hidden="true"></div>
    <div class="relative flex items-start justify-between gap-3">
      <p class="text-base font-medium text-white/80">{{ etiqueta() }}</p>
      <button
        type="button"
        data-slot="alternar-cifras"
        class="-me-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        [attr.aria-pressed]="oculto()"
        [attr.aria-label]="oculto() ? i18n.t('featured.show') : i18n.t('featured.hide')"
        (click)="oculto.set(!oculto())"
      >
        <fin-icon [name]="oculto() ? 'eyeOff' : 'eye'" class="[--icon-size:22px]" />
      </button>
    </div>
    <p
      data-slot="cifra-destacada"
      class="relative mt-2 text-[clamp(1.5rem,calc((100cqw-3rem)/(var(--cifras)*0.62)),3.25rem)] leading-none font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]"
      [style.--cifras]="cifraVisible().length"
    >
      {{ cifraVisible() }}
      @if (oculto()) {
        <span class="sr-only">{{ i18n.t('featured.hidden') }}</span>
      }
    </p>
    @if (detalle()) {
      <p class="relative mt-3 text-base text-white/80">{{ detalle() }}</p>
    }
  `,
})
export class InicioTabletaSaldoComponent {
  protected readonly i18n = inject(I18nService);
  readonly etiqueta = input.required<string>();
  readonly cifra = input.required<string>();
  readonly detalle = input('');
  readonly oculto = model(false);
  protected readonly cifraVisible = computed(() => (this.oculto() ? CIFRA_OCULTA : this.cifra()));
}
