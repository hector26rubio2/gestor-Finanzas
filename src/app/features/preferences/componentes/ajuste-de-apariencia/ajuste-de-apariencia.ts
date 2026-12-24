import { Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-ajuste-de-apariencia',
  imports: [FormsModule, HlmButton, FieldComponent, IconComponent, SegmentedComponent, UiSelectComponent],
  host: { class: '@container block min-w-0', 'data-slot': 'ajuste-de-apariencia' },
  template: `
    <article class="grid min-w-0 gap-4 rounded-card bg-card p-5 shadow-card" aria-labelledby="pref-apariencia-titulo">
      <h2 id="pref-apariencia-titulo" data-tour="preferencias-tema" class="text-lg font-bold">
        {{ fachada.i18n.t('preferences.appearance.title') }}
      </h2>
      <div class="grid gap-2">
        <span class="text-sm font-semibold">{{ fachada.i18n.t('preferences.theme.modeLabel') }}</span>
        <fin-segmented
          data-tour="preferencias-modo"
          [anchoCompleto]="true"
          [value]="fachada.modoActual()"
          [options]="fachada.modoOptions()"
          [ariaLabel]="fachada.i18n.t('preferences.theme.modeLabel')"
          (valueChange)="fachada.cambiarModo($event)"
        />
      </div>
      <div class="grid gap-2">
        <span id="pref-temas-etiqueta" class="text-sm font-semibold">{{
          fachada.i18n.t('preferences.theme.presetsLabel')
        }}</span>
        <div
          role="group"
          aria-labelledby="pref-temas-etiqueta"
          data-slot="temas"
          class="grid grid-cols-1 gap-2 @min-[20rem]:grid-cols-2"
        >
          @for (tema of fachada.temasDeRejilla(); track tema.id) {
            <button
              type="button"
              [class]="claseDeTema"
              [attr.aria-pressed]="!fachada.preferencias().custom && fachada.preferencias().theme === tema.id"
              [disabled]="!fachada.puedeEditar()"
              (click)="fachada.setTheme(tema.id)"
            >
              <span data-slot="miniatura-tema" [class]="claseDeMiniatura" aria-hidden="true">
                <span [style.background]="tema.fondo"></span><span [style.background]="tema.acento"></span>
              </span>
              <span class="min-w-0 flex-1 leading-tight wrap-anywhere">{{ tema.label }}</span>
              @if (!fachada.preferencias().custom && fachada.preferencias().theme === tema.id) {
                <fin-icon name="check" class="text-primary" />
              }
            </button>
          }
          @if (fachada.preferencias().customSaved; as miTema) {
            <button
              type="button"
              [class]="claseDeTema"
              [attr.aria-pressed]="fachada.preferencias().custom"
              [disabled]="!fachada.canCustomize()"
              (click)="fachada.usarMiTema()"
            >
              <span data-slot="miniatura-tema" [class]="claseDeMiniatura" aria-hidden="true">
                <span [style.background]="miTema.background"></span><span [style.background]="miTema.primary"></span>
              </span>
              <span class="min-w-0 flex-1 leading-tight wrap-anywhere">{{ miTema.name }}</span>
              @if (fachada.preferencias().custom) {
                <fin-icon name="check" class="text-primary" />
              }
            </button>
          }
          @if (conAccesoAEstudio() && fachada.canCustomize()) {
            <button
              hlmBtn
              variant="secondary"
              type="button"
              class="min-h-12 rounded-xl font-semibold whitespace-normal"
              data-slot="crear-mi-tema"
              (click)="fachada.abrirSeccion('studio')"
            >
              <fin-icon name="plus" /> {{ fachada.i18n.t('preferences.theme.create') }}
            </button>
          }
        </div>
        @if (fachada.preferencias().customSaved) {
          <button
            hlmBtn
            variant="ghost"
            type="button"
            class="min-h-11 justify-self-start rounded-xl"
            data-testid="borrar-mi-tema"
            [disabled]="!fachada.canCustomize()"
            (click)="fachada.borrarMiTema()"
          >
            {{ fachada.i18n.t('preferences.themeDelete') }}
          </button>
        }
      </div>
      <fin-field [label]="fachada.i18n.t('preferences.font.label')">
        <fin-select
          class="w-full"
          [options]="fachada.fontOptions()"
          [ngModel]="fachada.preferencias().font"
          [disabled]="!fachada.puedeEditar()"
          (ngModelChange)="fachada.setFont($event)"
          [ariaLabel]="fachada.i18n.t('preferences.font.label')"
        />
      </fin-field>
      <div class="grid gap-2" data-tour="preferencias-densidad">
        <span class="text-sm font-semibold">{{ fachada.i18n.t('preferences.density.label') }}</span>
        <fin-segmented
          [anchoCompleto]="true"
          [value]="fachada.preferencias().density"
          [options]="fachada.densityOptions()"
          [ariaLabel]="fachada.i18n.t('preferences.density.label')"
          (valueChange)="fachada.cambiarDensidad($event)"
        />
      </div>
      <div class="grid gap-3 @min-[20rem]:grid-cols-[minmax(0,1fr)_auto]">
        <fin-field data-tour="preferencias-idioma" [label]="fachada.i18n.t('preferences.language.label')">
          <fin-select
            class="w-full"
            [options]="fachada.languageOptions"
            [ngModel]="fachada.preferencias().locale"
            [disabled]="!fachada.puedeEditar()"
            (ngModelChange)="fachada.setLocale($event)"
            [ariaLabel]="fachada.i18n.t('preferences.language.label')"
          />
        </fin-field>
        <dl class="grid content-between gap-1 rounded-xl bg-muted px-4 py-2" data-slot="moneda-base">
          <dt class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.quick.currency') }}</dt>
          <dd class="m-0 font-bold">{{ fachada.monedaBase() }}</dd>
        </dl>
      </div>
      <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('preferences.currency.note') }}</p>
    </article>
  `,
})
export class AjusteDeAparienciaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly conAccesoAEstudio = input(true);
  protected readonly claseDeTema =
    'flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3 text-start text-sm font-medium hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-accent';
  protected readonly claseDeMiniatura =
    'grid size-6 flex-none grid-cols-2 overflow-hidden rounded-full border border-border';
}
