import { Component, inject } from '@angular/core';
import { PreferencesFachada, Seccion } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../../../componentes/lista-de-secciones/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';
import { AjusteDeIdiomaYFuenteComponent } from '../../../componentes/ajuste-de-idioma-y-fuente/ajuste-de-idioma-y-fuente';
import { AjusteDeTemasComponent } from '../../../componentes/ajuste-de-temas/ajuste-de-temas';
import { ThemeStudioComponent } from '../../../componentes/theme-studio/theme-studio';

@Component({
  selector: 'app-preferences-ultra',
  imports: [
    AjusteDeIdiomaYFuenteComponent,
    AjusteDeTemasComponent,
    DetalleDeSeccionComponent,
    ListaDeSeccionesComponent,
    PerfilDeUsuarioComponent,
    ThemeStudioComponent,
  ],
  host: {
    class: 'grid h-full min-h-0 min-w-0 grid-cols-[16rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-4',
    'data-slot': 'preferencias-ultra',
  },
  template: `
    <div class="relative flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto" data-slot="columna-de-secciones">
      <app-perfil-de-usuario [grande]="false" />
      <app-lista-de-secciones
        [marcarActiva]="true"
        [conChevron]="false"
        [llena]="true"
        [ocultas]="ocultas"
        (elegida)="fachada.seccion.set($event)"
      />
    </div>
    <div class="@container relative min-h-0 min-w-0 overflow-y-auto" data-slot="columna-de-detalle">
      @if (fachada.seccionVisibleEnUltra() === 'appearance') {
        <div
          class="grid h-full min-h-[40rem] grid-cols-2 grid-rows-[auto_minmax(0,1fr)] gap-4 @min-[1500px]:grid-cols-3 @min-[1500px]:grid-rows-[minmax(0,1fr)]"
          data-slot="detalle-de-seccion"
        >
          <app-ajuste-de-temas class="col-start-1 row-start-1" />
          <app-ajuste-de-idioma-y-fuente
            class="col-start-1 row-start-2 @min-[1500px]:col-start-2 @min-[1500px]:row-start-1"
          />
          <section
            class="relative col-start-2 row-span-2 row-start-1 flex min-h-0 min-w-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-border bg-card p-5 @min-[1500px]:col-start-3 @min-[1500px]:row-span-1"
            data-slot="estudio-en-vivo"
            [attr.aria-label]="fachada.i18n.t('preferences.studio.title')"
          >
            <header>
              <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
              <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
            </header>
            <fin-theme-studio class="min-h-0 flex-1" />
          </section>
        </div>
      } @else {
        <app-detalle-de-seccion [seccion]="fachada.seccionVisibleEnUltra()" />
      }
    </div>
  `,
})
export class PreferencesUltraComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly ocultas: readonly Seccion[] = ['studio'];
}
