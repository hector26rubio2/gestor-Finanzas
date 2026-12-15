import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { BudgetsPanelComponent } from '@features/budgets/budgets-panel';
import { PreferencesFachada, Seccion } from '../../preferences.fachada';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';
import { PrivacySectionComponent } from '../privacy-section/privacy-section';
import { ThemeStudioComponent } from '../theme-studio/theme-studio';
import { AjusteDeIdiomaYFuenteComponent } from '../ajuste-de-idioma-y-fuente/ajuste-de-idioma-y-fuente';
import { AjusteDeTemasComponent } from '../ajuste-de-temas/ajuste-de-temas';
import { SeccionDeCategoriasComponent } from '../seccion-de-categorias/seccion-de-categorias';
import { SeccionDeDatosComponent } from '../seccion-de-datos/seccion-de-datos';
import { SeccionDeMiembrosComponent } from '../seccion-de-miembros/seccion-de-miembros';
import { SeccionDeTutorialComponent } from '../seccion-de-tutorial/seccion-de-tutorial';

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
  host: {
    class: 'grid min-w-0 grid-cols-1 items-stretch gap-4 @3xl:grid-cols-2 @3xl:[&>*:only-child]:col-span-full',
    'data-slot': 'detalle-de-seccion',
  },
  template: `
    @switch (seccion()) {
      @case ('appearance') {
        <app-ajuste-de-temas [conSelectorDeModo]="conSelectorDeModo()" />
        <app-ajuste-de-idioma-y-fuente />
      }
      @case ('studio') {
        <article hlmCard [class]="plano() ? tarjetaPlana : 'gap-4 p-5'">
          @if (!plano()) {
            <header>
              <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
              <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
            </header>
          }
          <fin-theme-studio />
        </article>
      }
      @case ('organization') {
        <app-seccion-de-miembros [plano]="plano()" />
      }
      @case ('categories') {
        <app-seccion-de-categorias [plano]="plano()" />
      }
      @case ('budgets') {
        <fin-budgets-panel [plano]="plano()" />
      }
      @case ('data') {
        <app-seccion-de-datos [plano]="plano()" />
      }
      @case ('privacy') {
        <app-privacy-section [plano]="plano()" />
      }
      @case ('tutorial') {
        <app-seccion-de-tutorial [plano]="plano()" />
      }
    }
  `,
})
export class DetalleDeSeccionComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly seccion = input.required<Seccion>();
  readonly conSelectorDeModo = input(true);
  readonly plano = input(false);
  protected readonly tarjetaPlana = TARJETA_PLANA;
}
