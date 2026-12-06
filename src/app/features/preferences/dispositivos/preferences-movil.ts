import { Component, computed, inject, signal } from '@angular/core';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../partes/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';
import { SelectorDeTemaComponent } from '../partes/selector-de-tema';

@Component({
  selector: 'app-preferences-movil',
  imports: [
    DetalleDeSeccionComponent,
    HojaComponent,
    IconComponent,
    ListaDeSeccionesComponent,
    PerfilDeUsuarioComponent,
    SelectorDeTemaComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'preferencias-movil' },
  template: `
    <app-perfil-de-usuario [conChevron]="true" />
    <section
      class="overflow-hidden rounded-2xl border border-border bg-card"
      data-slot="ajustes-rapidos"
      [attr.aria-label]="fachada.i18n.t('preferences.appearance.title')"
    >
      <button
        type="button"
        class="flex min-h-16 w-full items-center gap-3 px-4 text-start hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        data-tour="preferencias-idioma"
        (click)="hojaDeIdioma.set(true)"
      >
        <span class="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary">
          <fin-icon name="settings" />
        </span>
        <strong class="min-w-0 flex-1 truncate">{{ fachada.i18n.t('preferences.language.label') }}</strong>
        <span class="max-w-[9rem] truncate text-sm font-semibold text-muted-foreground">
          {{ fachada.nombreDeIdioma() }}
        </span>
        <fin-icon name="next" class="text-muted-foreground" />
      </button>
      <div class="flex flex-col gap-2 border-t border-border px-4 py-3" data-tour="preferencias-tema">
        <div class="flex items-center gap-3">
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary">
            <fin-icon name="palette" />
          </span>
          <strong>{{ fachada.i18n.t('preferences.quick.theme') }}</strong>
        </div>
        <app-selector-de-tema />
      </div>
      <div class="flex min-h-16 items-center gap-3 border-t border-border px-4">
        <span class="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-primary">
          <fin-icon name="cash" />
        </span>
        <strong class="min-w-0 flex-1 truncate">{{ fachada.i18n.t('preferences.quick.currency') }}</strong>
        <span class="text-sm font-semibold text-muted-foreground">{{ fachada.store.baseCurrency() }}</span>
      </div>
    </section>
    <app-lista-de-secciones (elegida)="fachada.abrirSeccion($event)" />
    <fin-hoja
      [abierta]="fachada.detalleAbierto()"
      (abiertaChange)="fachada.detalleAbierto.set($event)"
      [titulo]="tituloDeLaHoja()"
    >
      @if (fachada.detalleAbierto()) {
        <app-detalle-de-seccion [seccion]="fachada.seccion()" />
      }
    </fin-hoja>
    <fin-hoja
      [abierta]="hojaDeIdioma()"
      (abiertaChange)="hojaDeIdioma.set($event)"
      [titulo]="fachada.i18n.t('preferences.language.label')"
    >
      <ul class="flex flex-col gap-1">
        @for (opcion of fachada.languageOptions; track opcion.value) {
          <li>
            <button
              type="button"
              class="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-3 text-start font-medium hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              [attr.aria-pressed]="fachada.store.preferences().locale === opcion.value"
              [disabled]="!fachada.can(fachada.P.preferencias.editar)"
              (click)="elegirIdioma(opcion.value)"
            >
              {{ opcion.label }}
              @if (fachada.store.preferences().locale === opcion.value) {
                <fin-icon name="check" class="text-primary" />
              }
            </button>
          </li>
        }
      </ul>
    </fin-hoja>
  `,
})
export class PreferencesMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly hojaDeIdioma = signal(false);
  protected readonly tituloDeLaHoja = computed(() => {
    const actual = this.fachada.secciones().find((item) => item.id === this.fachada.seccion());
    return actual ? this.fachada.i18n.t(actual.label) : '';
  });

  protected async elegirIdioma(locale: string): Promise<void> {
    await this.fachada.setLocale(locale);
    this.hojaDeIdioma.set(false);
  }
}
