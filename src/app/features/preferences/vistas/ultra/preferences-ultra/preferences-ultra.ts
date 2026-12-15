import { Component, inject } from '@angular/core';
import { PreferencesFachada, Seccion } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../../../componentes/lista-de-secciones/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';
import { ThemeStudioComponent } from '../../../componentes/theme-studio/theme-studio';

@Component({
  selector: 'app-preferences-ultra',
  imports: [DetalleDeSeccionComponent, ListaDeSeccionesComponent, PerfilDeUsuarioComponent, ThemeStudioComponent],
  host: {
    class:
      'grid h-full min-h-0 min-w-0 grid-cols-[16rem_minmax(0,1fr)_minmax(0,30rem)] grid-rows-[minmax(0,1fr)] items-stretch gap-6',
    'data-slot': 'preferencias-ultra',
  },
  template: `
    <div class="relative flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto" data-slot="columna-de-secciones">
      <app-perfil-de-usuario [grande]="false" />
      <app-lista-de-secciones
        [marcarActiva]="true"
        [conChevron]="false"
        [ocultas]="ocultas"
        (elegida)="fachada.seccion.set($event)"
      />
    </div>
    <div class="@container relative min-h-0 min-w-0 overflow-y-auto" data-slot="columna-de-detalle">
      <app-detalle-de-seccion [seccion]="fachada.seccionVisibleEnUltra()" />
    </div>
    <section
      class="relative flex min-h-0 min-w-0 flex-col gap-3 self-start overflow-y-auto rounded-2xl border border-border bg-card p-5"
      data-slot="estudio-en-vivo"
      [attr.aria-label]="fachada.i18n.t('preferences.studio.title')"
    >
      <header>
        <h2 class="text-base font-semibold">{{ fachada.i18n.t('preferences.studio.title') }}</h2>
        <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.studio.description') }}</p>
      </header>
      <fin-theme-studio />
    </section>
  `,
})
export class PreferencesUltraComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly ocultas: readonly Seccion[] = ['studio'];
}
