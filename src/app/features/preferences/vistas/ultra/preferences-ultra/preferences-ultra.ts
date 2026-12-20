import { Component, inject } from '@angular/core';
import { PreferencesFachada, Seccion } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../../../componentes/lista-de-secciones/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';
import { AjusteDeIdiomaYFuenteComponent } from '../../../componentes/ajuste-de-idioma-y-fuente/ajuste-de-idioma-y-fuente';
import { AjusteDeTemasComponent } from '../../../componentes/ajuste-de-temas/ajuste-de-temas';
import { SeccionDeTutorialComponent } from '../../../componentes/seccion-de-tutorial/seccion-de-tutorial';
import { SeccionDeCategoriasComponent } from '../../../componentes/seccion-de-categorias/seccion-de-categorias';
import { ThemeStudioComponent } from '../../../componentes/theme-studio/theme-studio';

@Component({
  selector: 'app-preferences-ultra',
  imports: [
    AjusteDeIdiomaYFuenteComponent,
    AjusteDeTemasComponent,
    DetalleDeSeccionComponent,
    ListaDeSeccionesComponent,
    PerfilDeUsuarioComponent,
    SeccionDeTutorialComponent,
    SeccionDeCategoriasComponent,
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
    <div
      class="@container relative min-h-0 min-w-0"
      [class.overflow-hidden]="fachada.seccionVisibleEnUltra() === 'appearance'"
      [class.overflow-y-auto]="
        fachada.seccionVisibleEnUltra() !== 'appearance' && fachada.seccionVisibleEnUltra() !== 'categories'
      "
      [class]="
        fachada.seccionVisibleEnUltra() === 'categories'
          ? '[@media(min-height:720px)]:overflow-hidden [@media(max-height:719px)]:overflow-y-auto'
          : ''
      "
      data-slot="columna-de-detalle"
    >
      @if (fachada.seccionVisibleEnUltra() === 'appearance') {
        <div
          class="grid h-full min-h-0 min-w-0 grid-rows-[minmax(0,1fr)_minmax(0,1.25fr)] items-stretch gap-4 @min-[850px]:grid-rows-[minmax(0,1fr)] @min-[850px]:grid-cols-[minmax(18rem,2fr)_minmax(0,3.5fr)] @min-[1500px]:grid-cols-[minmax(21rem,2fr)_minmax(0,4fr)]"
          data-slot="detalle-de-seccion"
        >
          <div
            class="grid min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-y-auto overscroll-contain [@media(max-height:900px)]:gap-2 [@media(max-height:900px)]:[&_article]:gap-2 [@media(max-height:900px)]:[&_article]:p-3 [@media(max-height:900px)]:[&_[data-slot=ajuste-de-idioma-y-fuente]_article]:grid [@media(max-height:900px)]:[&_[data-slot=ajuste-de-idioma-y-fuente]_article]:auto-rows-min [@media(max-height:900px)]:[&_[data-slot=ajuste-de-idioma-y-fuente]_article]:grid-cols-2 [@media(max-height:900px)]:[&_[data-slot=ajuste-de-idioma-y-fuente]_header]:col-span-2 [@media(max-height:900px)]:[&_[data-slot=miniatura-tema]]:h-9"
            data-slot="apariencia-ajustes"
          >
            <app-ajuste-de-temas [conAccesoAEstudio]="false" />
            <app-ajuste-de-idioma-y-fuente />
          </div>
          <section
            class="@container relative flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-card p-5 [@media(max-height:900px)]:gap-2 [@media(max-height:900px)]:p-3"
            data-slot="estudio-en-vivo"
            [attr.aria-label]="fachada.i18n.t('preferences.studio.title')"
          >
            <header>
              <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
              <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
            </header>
            <fin-theme-studio class="min-h-0 flex-1" [acotado]="true" />
          </section>
        </div>
      } @else if (fachada.seccionVisibleEnUltra() === 'tutorial') {
        <app-seccion-de-tutorial
          class="h-full min-h-0 [@media(max-height:599px)]:h-auto"
          [amplio]="true"
          data-slot="detalle-de-seccion"
        />
      } @else if (fachada.seccionVisibleEnUltra() === 'categories') {
        <app-seccion-de-categorias [ajusteUltrawide]="true" data-slot="detalle-de-seccion" />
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
