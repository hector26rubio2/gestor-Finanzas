import { Component, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { FormsModule } from '@angular/forms';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-ajuste-de-idioma-y-fuente',
  imports: [HlmCard, FormsModule, FieldComponent, UiSelectComponent],
  host: { class: '@container/formato block h-full min-w-0', 'data-slot': 'ajuste-de-idioma-y-fuente' },
  template: `
    <article
      hlmCard
      class="h-full justify-start gap-4 p-5 @min-[25rem]/formato:grid-cols-1! @min-[25rem]/formato:[&_fin-field_label]:grid @min-[25rem]/formato:[&_fin-field_label]:grid-cols-[minmax(0,1fr)_15rem] @min-[25rem]/formato:[&_fin-field_label]:items-center"
    >
      <header class="@min-[25rem]/formato:col-span-full!">
        <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.typographyLanguage.title') }}</h2>
      </header>
      <fin-field [label]="fachada.i18n.t('preferences.font.label')">
        <fin-select
          class="w-full"
          [options]="fachada.fontOptions()"
          [ngModel]="fachada.preferencias().font"
          [disabled]="!fachada.can(fachada.P.preferencias.editar)"
          (ngModelChange)="fachada.setFont($event)"
          [ariaLabel]="fachada.i18n.t('preferences.font.label')"
        />
      </fin-field>
      <fin-field data-tour="preferencias-idioma" [label]="fachada.i18n.t('preferences.language.label')">
        <fin-select
          class="w-full"
          [options]="fachada.languageOptions"
          [ngModel]="fachada.preferencias().locale"
          [disabled]="!fachada.can(fachada.P.preferencias.editar)"
          (ngModelChange)="fachada.setLocale($event)"
          [ariaLabel]="fachada.i18n.t('preferences.language.label')"
        />
      </fin-field>
      <fin-field data-tour="preferencias-densidad" [label]="fachada.i18n.t('preferences.density.label')">
        <fin-select
          class="w-full"
          [disabled]="!fachada.can(fachada.P.preferencias.editar)"
          [ngModel]="fachada.preferencias().density"
          [options]="fachada.densityOptions()"
          [ariaLabel]="fachada.i18n.t('preferences.density.label')"
          (ngModelChange)="fachada.setDensity($event)"
        />
      </fin-field>
    </article>
  `,
})
export class AjusteDeIdiomaYFuenteComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
