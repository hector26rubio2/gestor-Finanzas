import { Component, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../preferences-fachada';

@Component({
  selector: 'app-ajuste-de-temas',
  imports: [HlmCard, HlmButton, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'ajuste-de-temas' },
  template: `
    <article hlmCard class="gap-4 p-5">
      <header>
        <h2 data-tour="preferencias-tema" class="text-base font-semibold">
          {{ fachada.i18n.t('preferences.appearance.title') }}
        </h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.appearance.description') }}</p>
      </header>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
        @for (theme of fachada.themes(); track theme.id) {
          <button
            type="button"
            class="group grid gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-xs font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30 disabled:opacity-50"
            [attr.aria-pressed]="!fachada.store.preferences().custom && fachada.store.preferences().theme === theme.id"
            [disabled]="!fachada.can(fachada.P.preferencias.editar)"
            (click)="fachada.setTheme(theme.id)"
          >
            <i class="h-14 w-full rounded-md border border-border" [style.background]="theme.preview"></i>
            {{ theme.label }}
          </button>
        }
        @if (fachada.store.preferences().customSaved; as miTema) {
          <button
            type="button"
            class="grid gap-2 rounded-lg border border-border bg-card p-2.5 text-left text-xs font-medium transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/30"
            [attr.aria-pressed]="fachada.store.preferences().custom"
            [disabled]="!fachada.canCustomize()"
            (click)="fachada.usarMiTema()"
          >
            <i
              class="h-14 w-full rounded-md border border-border"
              [style.background]="'linear-gradient(135deg,' + miTema.background + ' 50%,' + miTema.primary + ' 50%)'"
            ></i>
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
      @if (fachada.canCustomize()) {
        <button hlmBtn variant="outline" class="self-start" type="button" (click)="fachada.abrirSeccion('studio')">
          <fin-icon name="edit" /> {{ fachada.i18n.t('preferences.studio.open') }}
        </button>
      }
    </article>
  `,
})
export class AjusteDeTemasComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
