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
      'mx-auto mt-6 mb-0 grid w-full max-w-[60ch] justify-items-start gap-3 rounded-card border border-border bg-card p-6 text-foreground max-[599.98px]:mx-4 max-[599.98px]:w-[calc(100%-2rem)] max-[599.98px]:border-0 max-[599.98px]:p-5 max-[599.98px]:shadow-card tableta:mt-16 tableta:max-w-[34rem] tableta:justify-items-center tableta:gap-4 tableta:border-0 tableta:p-10 tableta:text-center tableta:shadow-card',
  },
  template: `
    <section class="contents" role="status">
      <span
        class="grid size-11 place-items-center rounded-lg bg-muted text-muted-foreground compacto:rounded-xl hoja:bg-accent hoja:text-primary tableta:size-16 tableta:rounded-full tableta:[--icon-size:32px]"
        aria-hidden="true"
      >
        <fin-icon name="info" />
      </span>
      <h1 class="text-[1.2rem] font-semibold tableta:text-3xl tableta:font-bold">
        {{ i18n.t('notFound.title') }}
      </h1>
      <p class="leading-[1.6] text-muted-foreground tableta:text-lg">
        {{ i18n.t('notFound.detail') }}
      </p>
      <div class="mt-1.5 flex flex-wrap items-center gap-2 tableta:justify-center">
        <a hlmBtn routerLink="/dashboard" class="hoja:min-h-11">{{ i18n.t('notFound.goHome') }}</a>
        <button hlmBtn variant="ghost" type="button" class="hoja:min-h-11" (click)="volver()">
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
