import { Component, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-seccion-de-tutorial',
  imports: [HlmCard, HlmButton, HlmSwitchImports, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'seccion-de-tutorial' },
  template: `
    <article hlmCard class="max-w-2xl gap-4 p-5" data-tour="preferencias-tutorial">
      <header>
        <h2 class="text-base font-semibold">{{ fachada.i18n.t('tutorial.settings.title') }}</h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('tutorial.settings.descriptionCenter') }}</p>
      </header>
      <div class="flex flex-wrap gap-2.5">
        <button hlmBtn variant="outline" type="button" data-testid="ver-tutorial" (click)="fachada.verTutorial()">
          <fin-icon name="play" /> {{ fachada.i18n.t('tutorial.settings.start') }}
        </button>
        <button hlmBtn type="button" data-testid="abrir-centro-de-tutoriales" (click)="fachada.tutorial.abrirCentro()">
          <fin-icon name="list" /> {{ fachada.i18n.t('tutorial.settings.center') }}
        </button>
      </div>
      <div class="flex items-center justify-between gap-4">
        <div class="grid gap-0.5">
          <span id="tutorial-al-entrar" class="text-sm font-medium">{{
            fachada.i18n.t('tutorial.settings.onEnter')
          }}</span>
          <span class="text-xs text-muted-foreground">{{ fachada.i18n.t('tutorial.settings.onEnterHint') }}</span>
        </div>
        <hlm-switch
          aria-labelledby="tutorial-al-entrar"
          [checked]="fachada.tutorial.alEntrar()"
          (checkedChange)="fachada.ofrecerAlEntrar($event)"
        />
      </div>
    </article>
  `,
})
export class SeccionDeTutorialComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
