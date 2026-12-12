import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { BudgetsPanelComponent } from '@features/budgets/budgets-panel';
import { PreferencesFachada, Seccion } from '../preferences-fachada';
import { PrivacySectionComponent } from '../privacy/privacy-section';
import { ThemeStudioComponent } from '../theme-studio/theme-studio';
import { AjusteDeIdiomaYFuenteComponent } from './ajuste-de-idioma-y-fuente';
import { AjusteDeTemasComponent } from './ajuste-de-temas';
import { SeccionDeCategoriasComponent } from './seccion-de-categorias';
import { SeccionDeDatosComponent } from './seccion-de-datos';
import { SeccionDeMiembrosComponent } from './seccion-de-miembros';
import { SeccionDeTutorialComponent } from './seccion-de-tutorial';

@Component({
  selector: 'app-detalle-de-seccion',
  imports: [
    HlmCard,
    AjusteDeIdiomaYFuenteComponent,
    AjusteDeTemasComponent,
    BudgetsPanelComponent,
    PrivacySectionComponent,
    SeccionDeCategoriasComponent,
    SeccionDeDatosComponent,
    SeccionDeMiembrosComponent,
    SeccionDeTutorialComponent,
    ThemeStudioComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'detalle-de-seccion' },
  template: `
    @switch (seccion()) {
      @case ('appearance') {
        <app-ajuste-de-temas [conSelectorDeModo]="conSelectorDeModo()" />
        <app-ajuste-de-idioma-y-fuente />
      }
      @case ('studio') {
        <article hlmCard class="gap-4 p-5">
          <header>
            <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
            <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
          </header>
          <fin-theme-studio />
        </article>
      }
      @case ('organization') {
        <app-seccion-de-miembros />
      }
      @case ('categories') {
        <app-seccion-de-categorias />
      }
      @case ('budgets') {
        <fin-budgets-panel />
      }
      @case ('data') {
        <app-seccion-de-datos />
      }
      @case ('privacy') {
        <app-privacy-section />
      }
      @case ('tutorial') {
        <app-seccion-de-tutorial />
      }
    }
  `,
})
export class DetalleDeSeccionComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly seccion = input.required<Seccion>();
  readonly conSelectorDeModo = input(true);
}
