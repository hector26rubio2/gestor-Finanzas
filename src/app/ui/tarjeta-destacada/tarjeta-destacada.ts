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
    class:
      '@container relative block min-w-0 content-center overflow-hidden rounded-card bg-hero px-4 py-3.5 text-white',
  },
  template: `
    <div class="flex items-start justify-between gap-3">
      <p class="min-w-0 text-sm font-medium text-white/85">{{ etiqueta() }}</p>
      @if (ocultable()) {
        <button
          type="button"
          data-slot="alternar-cifras"
          class="-me-1 -mt-0.5 grid size-11 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
      class="-mt-3 pe-12 text-[clamp(1.1rem,calc((100cqw-5rem)/(var(--cifras)*0.62)),2.1rem)] leading-tight font-bold tracking-tight tabular-nums [overflow-wrap:anywhere]"
      [style.--cifras]="cifraVisible().length"
      [hlmTooltip]="oculto() ? null : cifra()"
    >
      {{ cifraVisible() }}
      @if (oculto()) {
        <span class="sr-only">{{ i18n.t('featured.hidden') }}</span>
      }
    </p>
    <div class="mt-1 text-xs text-white/85 empty:hidden"><ng-content /></div>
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
