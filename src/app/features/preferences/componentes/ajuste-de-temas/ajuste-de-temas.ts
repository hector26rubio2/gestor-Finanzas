import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SelectorDeTemaComponent } from '../selector-de-tema/selector-de-tema';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-ajuste-de-temas',
  imports: [HlmCard, HlmButton, IconComponent, SelectorDeTemaComponent],
  host: { class: 'block h-full min-w-0', 'data-slot': 'ajuste-de-temas' },
  template: `
    <article hlmCard class="h-full gap-4 p-5">
      <header>
        <h2 data-tour="preferencias-tema" class="text-base font-semibold">
          {{ fachada.i18n.t('preferences.appearance.title') }}
        </h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.appearance.description') }}</p>
      </header>
      @if (conSelectorDeModo()) {
        <app-selector-de-tema />
      }
      <div
        data-slot="paletas-de-apariencia"
        class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3"
        [class]="
          compacto()
            ? 'grid-cols-3! gap-1.5 [&_button]:min-w-0 [&_button]:gap-1 [&_button]:px-1.5 [&_button]:py-1 [&_[data-slot=miniatura-tema]]:h-5!'
            : ''
        "
      >
        @for (theme of fachada.themes(); track theme.id) {
          <button
            type="button"
            class="group grid gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-xs font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30 disabled:opacity-50"
            [attr.aria-pressed]="!fachada.preferencias().custom && fachada.preferencias().theme === theme.id"
            [disabled]="!fachada.can(fachada.P.preferencias.editar)"
            (click)="fachada.setTheme(theme.id)"
          >
            <span
              data-slot="miniatura-tema"
              class="grid h-14 w-full grid-cols-2 overflow-hidden rounded-md border border-border"
            >
              <span [style.background]="theme.fondo"></span><span [style.background]="theme.acento"></span>
            </span>
            {{ theme.label }}
          </button>
        }
        @if (fachada.preferencias().customSaved; as miTema) {
          <button
            type="button"
            class="grid gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-xs font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30"
            [attr.aria-pressed]="fachada.preferencias().custom"
            [disabled]="!fachada.canCustomize()"
            (click)="fachada.usarMiTema()"
          >
            <span
              data-slot="miniatura-tema"
              class="grid h-14 w-full grid-cols-2 overflow-hidden rounded-md border border-border"
            >
              <span [style.background]="miTema.background"></span><span [style.background]="miTema.primary"></span>
            </span>
            {{ miTema.name }}
          </button>
          <button
            hlmBtn
            variant="ghost"
            size="sm"
            type="button"
            data-testid="borrar-mi-tema"
            [disabled]="!fachada.canCustomize()"
            (click)="fachada.borrarMiTema()"
          >
            {{ fachada.i18n.t('preferences.themeDelete') }}
          </button>
        }
      </div>
      @if (conAccesoAEstudio() && fachada.canCustomize()) {
        <button hlmBtn variant="outline" class="self-start" type="button" (click)="fachada.abrirSeccion('studio')">
          <fin-icon name="edit" /> {{ fachada.i18n.t('preferences.studio.open') }}
        </button>
      }
    </article>
  `,
})
export class AjusteDeTemasComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly compacto = input(false);
  readonly conSelectorDeModo = input(true);
  readonly conAccesoAEstudio = input(true);
}
