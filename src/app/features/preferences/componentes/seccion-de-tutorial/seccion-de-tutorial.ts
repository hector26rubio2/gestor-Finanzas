import { NgTemplateOutlet } from '@angular/common';
import { CentroDeTutorialesComponent } from '@shared/tutorial/centro-de-tutoriales';
import { Component, inject, input, viewChild } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../preferences.fachada';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';

@Component({
  selector: 'app-seccion-de-tutorial',
  imports: [NgTemplateOutlet, CentroDeTutorialesComponent, HlmCard, HlmButton, HlmSwitchImports, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'seccion-de-tutorial' },
  template: `
    <article
      hlmCard
      [class]="
        plano()
          ? tarjetaPlana
          : amplio()
            ? 'grid h-full min-h-0 min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-4 p-5 [@media(max-height:599px)]:h-auto [@media(max-height:599px)]:grid-rows-none'
            : 'max-w-2xl gap-4 p-5'
      "
      data-tour="preferencias-tutorial"
    >
      @if (!plano()) {
        <header [class]="amplio() ? 'flex flex-wrap items-start justify-between gap-x-5 gap-y-2' : ''">
          <div>
            <h2 class="text-base font-semibold">{{ fachada.i18n.t('tutorial.settings.title') }}</h2>
            <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('tutorial.settings.descriptionCenter') }}</p>
          </div>
          @if (amplio()) {
            <ng-container [ngTemplateOutlet]="acciones" />
          }
        </header>
        @if (!amplio()) {
          <ng-container [ngTemplateOutlet]="acciones" />
        }
        <ng-template #acciones>
          <div class="flex flex-wrap gap-2.5">
            <button hlmBtn variant="outline" type="button" data-testid="ver-tutorial" (click)="fachada.verTutorial()">
              <fin-icon name="play" /> {{ fachada.i18n.t('tutorial.settings.start') }}
            </button>
            <button hlmBtn type="button" data-testid="abrir-centro-de-tutoriales" (click)="abrirCentro()">
              <fin-icon name="list" /> {{ fachada.i18n.t('tutorial.settings.center') }}
            </button>
          </div>
        </ng-template>
      } @else {
        <ul class="divide-y divide-border" data-slot="acciones-de-tutorial">
          <li>
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-3 text-start font-semibold focus-visible:outline-2 focus-visible:outline-ring"
              data-testid="ver-tutorial"
              (click)="fachada.verTutorial()"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <fin-icon name="play" class="[--icon-size:20px]" />
              </span>
              <span class="min-w-0 flex-1 truncate">{{ fachada.i18n.t('tutorial.settings.start') }}</span>
              <fin-icon name="next" class="text-muted-foreground" />
            </button>
          </li>
          <li>
            <button
              type="button"
              class="flex min-h-14 w-full items-center gap-3 text-start font-semibold focus-visible:outline-2 focus-visible:outline-ring"
              data-testid="abrir-centro-de-tutoriales"
              (click)="abrirCentro()"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <fin-icon name="list" class="[--icon-size:20px]" />
              </span>
              <span class="min-w-0 flex-1 truncate">{{ fachada.i18n.t('tutorial.settings.center') }}</span>
              <fin-icon name="next" class="text-muted-foreground" />
            </button>
          </li>
        </ul>
      }
      <div
        [class]="
          amplio()
            ? 'flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border pb-3'
            : 'flex min-h-14 items-center justify-between gap-4'
        "
      >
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
      <fin-centro-de-tutoriales
        #catalogo
        [class]="amplio() ? 'block min-h-0 min-w-0' : ''"
        [integrado]="true"
        [amplio]="amplio()"
      />
    </article>
  `,
})
export class SeccionDeTutorialComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
  readonly amplio = input(false);
  private readonly catalogo = viewChild.required<CentroDeTutorialesComponent>('catalogo');

  protected abrirCentro(): void {
    if (this.amplio()) {
      this.catalogo().enfocarBusqueda();
      return;
    }
    this.fachada.tutorial.abrirCentro();
  }
  protected readonly tarjetaPlana = TARJETA_PLANA;
}
