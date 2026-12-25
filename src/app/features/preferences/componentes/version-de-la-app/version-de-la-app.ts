import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { AppStore } from '@core/state';
import { formatDateTimeLong } from '@core/utils/dates';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-version-de-la-app',
  imports: [HlmCard, HlmButton, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'version-de-la-app' },
  template: `
    <article
      hlmCard
      [class]="
        plano()
          ? tarjetaPlana
          : pantalla.dispositivo() === 'escritorio'
            ? 'w-full flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3 p-5'
            : 'max-w-2xl gap-3 p-5'
      "
    >
      <header class="min-w-0">
        <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.app.hello') }}</h2>
        <p class="text-xs text-muted-foreground">
          {{ fachada.i18n.t('preferences.app.version', { date: publicada }) }}
        </p>
      </header>
      <div>
        <a
          hlmBtn
          variant="outline"
          href="android/finanzas-prueba.apk"
          download
          class="max-[599.98px]:min-h-11 max-[599.98px]:w-full"
        >
          <fin-icon name="download" /> {{ fachada.i18n.t('preferences.app.android') }}
        </a>
      </div>
    </article>
  `,
})
export class VersionDeLaAppComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly pantalla = inject(Pantalla);
  readonly plano = input(false);
  protected readonly tarjetaPlana = TARJETA_PLANA;
  protected readonly publicada = formatDateTimeLong(
    new Date(document.lastModified),
    inject(AppStore).preferences().locale,
  );
}
