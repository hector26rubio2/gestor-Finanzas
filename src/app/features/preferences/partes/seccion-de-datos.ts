import { Component, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-seccion-de-datos',
  imports: [HlmCard, HlmButton],
  host: { class: 'block min-w-0', 'data-slot': 'seccion-de-datos' },
  template: `
    <article hlmCard class="max-w-2xl gap-3 p-5">
      <header>
        <h2 data-tour="preferencias-datos" class="text-base font-semibold">
          {{ fachada.i18n.t('preferences.localData.title') }}
        </h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.localData.description') }}</p>
      </header>
      <div class="flex flex-wrap gap-2.5">
        <button hlmBtn variant="outline" (click)="fachada.logout()">
          {{ fachada.i18n.t('preferences.logoutButton') }}
        </button>
      </div>
    </article>
  `,
})
export class SeccionDeDatosComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
