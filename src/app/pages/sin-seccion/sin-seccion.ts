import { Component, computed, inject } from '@angular/core';
import { IconComponent } from '@ui/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { RouterLink } from '@angular/router';
import { RemoteBootstrap } from '@core/session';
import { AppStore } from '@core/state';
import { I18nService } from '@core/i18n';

@Component({
  selector: 'fin-sin-seccion',
  imports: [IconComponent, HlmButton, RouterLink],
  templateUrl: './sin-seccion.html',
  host: {
    class:
      'mx-auto mt-6 mb-0 grid max-w-[60ch] justify-items-start gap-3 rounded-card border border-border bg-card p-8 text-foreground min-[600px]:max-[1279.98px]:mt-16 min-[600px]:max-[1279.98px]:w-full min-[600px]:max-[1279.98px]:max-w-[34rem] min-[600px]:max-[1279.98px]:justify-items-center min-[600px]:max-[1279.98px]:gap-4 min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:p-10 min-[600px]:max-[1279.98px]:text-center min-[600px]:max-[1279.98px]:shadow-card',
  },
})
export class SinSeccionComponent {
  readonly i18n = inject(I18nService);
  private readonly arranque = inject(RemoteBootstrap);
  private readonly store = inject(AppStore);

  readonly haySesion = computed(() => !!this.store.user());

  reintentar(): void {
    void this.arranque.initialize();
  }
}
