import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';

@Component({
  selector: 'fin-no-encontrada',
  imports: [HlmButton, RouterLink, IconComponent],
  host: {
    class:
      'mx-auto mt-6 mb-0 grid w-full max-w-[60ch] justify-items-start gap-3 rounded-card border border-border bg-card p-6 text-foreground max-[599.98px]:mx-4 max-[599.98px]:w-[calc(100%-2rem)] max-[599.98px]:border-0 max-[599.98px]:p-5 max-[599.98px]:shadow-card min-[600px]:max-[1279.98px]:mt-16 min-[600px]:max-[1279.98px]:max-w-[34rem] min-[600px]:max-[1279.98px]:justify-items-center min-[600px]:max-[1279.98px]:gap-4 min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:p-10 min-[600px]:max-[1279.98px]:text-center min-[600px]:max-[1279.98px]:shadow-card',
  },
  template: `
    <section class="contents" role="status">
      <span
        class="grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground max-[1279.98px]:rounded-xl max-[1279.98px]:bg-accent max-[1279.98px]:text-primary min-[600px]:max-[1279.98px]:size-16 min-[600px]:max-[1279.98px]:rounded-full min-[600px]:max-[1279.98px]:[--icon-size:32px]"
        aria-hidden="true"
      >
        <fin-icon name="info" />
      </span>
      <h1
        class="text-[1.2rem] font-semibold min-[600px]:max-[1279.98px]:text-3xl min-[600px]:max-[1279.98px]:font-bold"
      >
        {{ i18n.t('notFound.title') }}
      </h1>
      <p class="leading-[1.6] text-muted-foreground min-[600px]:max-[1279.98px]:text-lg">
        {{ i18n.t('notFound.detail') }}
      </p>
      <div class="mt-1.5 flex flex-wrap items-center gap-2 min-[600px]:max-[1279.98px]:justify-center">
        <a hlmBtn routerLink="/dashboard" class="max-[1279.98px]:min-h-11">{{ i18n.t('notFound.goHome') }}</a>
        <button hlmBtn variant="ghost" type="button" class="max-[1279.98px]:min-h-11" (click)="volver()">
          {{ i18n.t('workspace.cardPayment.back') }}
        </button>
      </div>
    </section>
  `,
})
export class NoEncontradaComponent {
  readonly i18n = inject(I18nService);
  private readonly ubicacion = inject(Location);

  volver(): void {
    this.ubicacion.back();
  }
}
