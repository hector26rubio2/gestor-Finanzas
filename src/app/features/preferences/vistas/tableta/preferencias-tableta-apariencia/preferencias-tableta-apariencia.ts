import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { FieldComponent } from '@ui/field';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { UiSelectComponent } from '@ui/select';
import { PreferencesFachada } from '../../../preferences.fachada';

@Component({
  selector: 'app-preferencias-tableta-apariencia',
  imports: [FieldComponent, FormsModule, HlmButton, IconComponent, SegmentedComponent, UiSelectComponent],
  host: {
    class: '@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    'data-slot': 'preferencias-tableta-apariencia',
  },
  template: `
    <div
      class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain p-1"
      data-slot="apariencia-controles-desplazables"
    >
      <div
        class="grid min-w-0 content-start items-start gap-3"
        [class]="
          verticalCompacta() ? 'grid-cols-1 @[35rem]:grid-cols-[minmax(0,0.48fr)_minmax(0,0.52fr)]' : 'grid-cols-2'
        "
      >
        <section
          class="grid min-w-0 gap-4 p-5"
          [class]="verticalCompacta() ? 'p-2! gap-2!' : ''"
          aria-labelledby="pref-tema-titulo"
        >
          <header>
            <h3 id="pref-tema-titulo" data-tour="preferencias-tema" class="text-lg font-bold">
              {{ fachada.i18n.t(verticalCompacta() ? 'preferences.quick.theme' : 'preferences.appearance.title') }}
            </h3>
            @if (!verticalCompacta()) {
              <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('preferences.appearance.description') }}</p>
            }
          </header>
          <fin-segmented
            data-tour="preferencias-modo"
            [value]="fachada.modoActual()"
            [options]="fachada.modoOptions()"
            [ariaLabel]="fachada.i18n.t('preferences.quick.theme')"
            (valueChange)="fachada.cambiarModo($event)"
          />
          <div
            class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,7rem),1fr))] gap-3"
            data-slot="temas"
            [class]="verticalCompacta() ? 'gap-1.5! grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))]!' : ''"
          >
            @for (theme of fachada.themes(); track theme.id) {
              <button
                hlmBtn
                variant="ghost"
                type="button"
                class="grid h-auto min-h-11 justify-stretch gap-2 rounded-xl bg-muted/50 p-2.5 text-start text-sm font-medium whitespace-normal transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:ring-2 aria-pressed:ring-primary disabled:opacity-50"
                [attr.aria-pressed]="!fachada.preferencias().custom && fachada.preferencias().theme === theme.id"
                [disabled]="!fachada.puedeEditar()"
                (click)="fachada.setTheme(theme.id)"
              >
                <span
                  data-slot="miniatura-tema"
                  [class]="verticalCompacta() ? 'h-6!' : ''"
                  class="grid h-9 w-full grid-cols-2 overflow-hidden rounded-lg"
                >
                  <span [style.background]="theme.fondo"></span><span [style.background]="theme.acento"></span>
                </span>
                {{ theme.label }}
              </button>
            }
            @if (fachada.preferencias().customSaved; as miTema) {
              <button
                hlmBtn
                variant="ghost"
                type="button"
                class="grid h-auto min-h-11 justify-stretch gap-2 rounded-xl bg-muted/50 p-2.5 text-start text-sm font-medium whitespace-normal transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring aria-pressed:bg-accent aria-pressed:ring-2 aria-pressed:ring-primary"
                [attr.aria-pressed]="fachada.preferencias().custom"
                [disabled]="!fachada.canCustomize()"
                (click)="fachada.usarMiTema()"
              >
                <span
                  data-slot="miniatura-tema"
                  [class]="verticalCompacta() ? 'h-6!' : ''"
                  class="grid h-9 w-full grid-cols-2 overflow-hidden rounded-lg"
                >
                  <span [style.background]="miTema.background"></span><span [style.background]="miTema.primary"></span>
                </span>
                {{ miTema.name }}
              </button>
            }
          </div>
          <div class="flex flex-wrap gap-2">
            @if (fachada.canCustomize()) {
              <button hlmBtn variant="outline" class="min-h-11" type="button" (click)="fachada.abrirSeccion('studio')">
                <fin-icon name="edit" /> {{ fachada.i18n.t('preferences.studio.open') }}
              </button>
            }
            @if (fachada.preferencias().customSaved) {
              <button
                hlmBtn
                variant="ghost"
                class="min-h-11"
                type="button"
                data-testid="borrar-mi-tema"
                [disabled]="!fachada.canCustomize()"
                (click)="fachada.borrarMiTema()"
              >
                {{ fachada.i18n.t('preferences.themeDelete') }}
              </button>
            }
          </div>
        </section>
        <section
          class="@container/formato grid min-w-0 gap-4 p-5"
          [class]="verticalCompacta() ? 'p-2! gap-2!' : ''"
          aria-labelledby="pref-formato-titulo"
        >
          <h3 id="pref-formato-titulo" class="text-lg font-bold">
            {{ fachada.i18n.t('preferences.typographyLanguage.title') }}
          </h3>
          <div
            class="grid grid-cols-1 gap-4 @min-[23rem]/formato:[&_fin-field_label]:grid @min-[23rem]/formato:[&_fin-field_label]:grid-cols-[minmax(0,1fr)_15rem] @min-[23rem]/formato:[&_fin-field_label]:items-center"
            [class]="verticalCompacta() ? 'grid-cols-1! gap-2!' : ''"
          >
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
          </div>
          <div
            class="grid gap-2 @min-[23rem]/formato:grid-cols-[minmax(0,1fr)_15rem] @min-[23rem]/formato:items-center"
            [class]="verticalCompacta() ? 'gap-1!' : ''"
            data-tour="preferencias-densidad"
          >
            <span id="pref-densidad-etiqueta" class="text-xs font-medium text-muted-foreground">{{
              fachada.i18n.t('preferences.density.label')
            }}</span>
            <fin-segmented
              class="@min-[23rem]/formato:[&_[role=tablist]]:w-full!"
              [value]="fachada.preferencias().density"
              [options]="fachada.densityOptions()"
              [ariaLabel]="fachada.i18n.t('preferences.density.label')"
              (valueChange)="fachada.cambiarDensidad($event)"
            />
          </div>
          <dl
            class="grid gap-1 rounded-xl bg-muted/50 p-3"
            [class]="verticalCompacta() ? 'grid-cols-[1fr_auto] items-center px-2! py-1.5!' : ''"
            data-slot="moneda-base"
          >
            <dt class="text-xs font-medium text-muted-foreground">
              {{ fachada.i18n.t('preferences.quick.currency') }}
            </dt>
            <dd class="m-0 text-base font-bold">{{ fachada.monedaBase() }}</dd>
            <dd class="m-0 text-sm text-muted-foreground" [class.col-span-2]="verticalCompacta()">
              {{ fachada.i18n.t('preferences.currency.note') }}
            </dd>
          </dl>
        </section>
      </div>
    </div>
  `,
})
export class PreferenciasTabletaAparienciaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected verticalCompacta(): boolean {
    return !this.fachada.horizontal();
  }
}
