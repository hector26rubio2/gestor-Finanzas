import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon/icon';

export const CIFRA_OCULTA = '••••••';

@Component({
  selector: 'fin-tarjeta-destacada',
  imports: [HlmTooltip, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-slot': 'tarjeta-destacada',
    class: '@container relative block min-w-0 overflow-hidden rounded-card bg-hero p-5 text-white shadow-hero',
  },
  template: `
    <div
      class="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-white/10"
      aria-hidden="true"
    ></div>
    <div class="pointer-events-none absolute top-8 -right-3 size-20 rounded-full bg-white/10" aria-hidden="true"></div>
    <div class="relative flex items-start justify-between gap-3">
      <p class="min-w-0 text-sm font-medium text-white/75">{{ etiqueta() }}</p>
      @if (ocultable()) {
        <button
          type="button"
          data-slot="alternar-cifras"
          class="-me-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          [attr.aria-pressed]="oculto()"
          [attr.aria-label]="oculto() ? i18n.t('featured.show') : i18n.t('featured.hide')"
          (click)="alternar()"
        >
          <fin-icon [name]="oculto() ? 'eyeOff' : 'eye'" class="[--icon-size:22px]" />
        </button>
      }
    </div>
    <p
      data-slot="cifra-destacada"
      class="relative mt-1 text-[clamp(1.1rem,calc((100cqw-2.5rem)/(var(--cifras)*0.62)),2.1rem)] leading-tight font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]"
      [style.--cifras]="cifraVisible().length"
      [hlmTooltip]="oculto() ? null : cifra()"
    >
      {{ cifraVisible() }}
      @if (oculto()) {
        <span class="sr-only">{{ i18n.t('featured.hidden') }}</span>
      }
    </p>
    <div class="relative">
      <ng-content />
    </div>
  `,
})
export class TarjetaDestacadaComponent {
  readonly i18n = inject(I18nService);
  readonly etiqueta = input.required<string>();
  readonly cifra = input.required<string>();
  readonly ocultable = input(true);
  readonly oculto = model(false);
  readonly cifraVisible = computed(() => (this.oculto() ? CIFRA_OCULTA : this.cifra()));

  alternar(): void {
    this.oculto.update((valor) => !valor);
  }
}
