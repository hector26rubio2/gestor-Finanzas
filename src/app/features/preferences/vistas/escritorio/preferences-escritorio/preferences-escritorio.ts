import { Component, inject } from '@angular/core';
import { ThemePreviewComponent } from '../../../componentes/theme-preview/theme-preview';
import { PreferencesFachada } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../../../componentes/lista-de-secciones/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';

@Component({
  selector: 'app-preferences-escritorio',
  imports: [DetalleDeSeccionComponent, ListaDeSeccionesComponent, PerfilDeUsuarioComponent, ThemePreviewComponent],
  host: {
    class:
      'grid h-full min-h-0 min-w-0 grid-cols-[13rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-stretch gap-5 min-[1600px]:grid-cols-[15rem_minmax(0,1fr)_22rem]',
    'data-slot': 'preferencias-escritorio',
  },
  template: `
    <div class="relative flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto" data-slot="columna-de-secciones">
      <app-perfil-de-usuario [grande]="false" />
      <app-lista-de-secciones [marcarActiva]="true" [conChevron]="false" (elegida)="fachada.seccion.set($event)" />
    </div>
    <div
      class="@container relative flex min-h-0 min-w-0 flex-col gap-5 overflow-y-auto"
      data-slot="columna-de-detalle"
      [class.min-[1600px]:col-span-2]="fachada.seccion() !== 'appearance'"
    >
      <app-detalle-de-seccion [seccion]="fachada.seccion()" />
      @if (fachada.seccion() === 'appearance') {
        <aside
          class="flex min-w-0 flex-col gap-3 min-[1600px]:hidden"
          data-slot="vista-previa-compacta"
          [attr.aria-label]="fachada.i18n.t('preferences.preview.label')"
        >
          <h2 class="text-xs font-semibold tracking-wide text-muted-foreground">
            {{ fachada.i18n.t('preferences.preview.label') }}
          </h2>
          <div inert aria-hidden="true"><fin-theme-preview [palette]="fachada.paletaActual()" /></div>
        </aside>
      }
    </div>
    @if (fachada.seccion() === 'appearance') {
      <aside
        class="relative hidden min-h-0 min-w-0 flex-col gap-3 overflow-y-auto min-[1600px]:flex"
        data-slot="vista-previa-del-tema"
        [attr.aria-label]="fachada.i18n.t('preferences.preview.label')"
      >
        <h2 class="text-xs font-semibold tracking-wide text-muted-foreground">
          {{ fachada.i18n.t('preferences.preview.label') }}
        </h2>
        <div inert aria-hidden="true"><fin-theme-preview [palette]="fachada.paletaActual()" /></div>
      </aside>
    }
  `,
})
export class PreferencesEscritorioComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
