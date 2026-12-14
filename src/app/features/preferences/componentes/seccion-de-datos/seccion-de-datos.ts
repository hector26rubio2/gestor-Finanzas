import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../preferences.fachada';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';

@Component({
  selector: 'app-seccion-de-datos',
  imports: [HlmCard, HlmButton, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'seccion-de-datos' },
  template: `
    <article hlmCard [class]="plano() ? tarjetaPlana : 'max-w-2xl gap-3 p-5'">
      @if (!plano()) {
        <header>
          <h2 data-tour="preferencias-datos" class="text-base font-semibold">
            {{ fachada.i18n.t('preferences.localData.title') }}
          </h2>
          <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.localData.description') }}</p>
        </header>
      }
      <div class="flex flex-wrap gap-2.5" [attr.data-tour]="plano() ? 'preferencias-datos' : null">
        <button
          hlmBtn
          variant="outline"
          class="max-[599.98px]:min-h-11 max-[599.98px]:w-full"
          (click)="fachada.logout()"
        >
          <fin-icon name="logout" /> {{ fachada.i18n.t('preferences.logoutButton') }}
        </button>
      </div>
    </article>
  `,
})
export class SeccionDeDatosComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
  protected readonly tarjetaPlana = TARJETA_PLANA;
}
