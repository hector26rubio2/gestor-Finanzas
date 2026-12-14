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
      'grid min-w-0 grid-cols-[13rem_minmax(0,1fr)] min-[1600px]:grid-cols-[15rem_minmax(0,1fr)_22rem] items-start gap-5',
    'data-slot': 'preferencias-escritorio',
  },
  template: `
    <div class="sticky top-4 flex min-w-0 flex-col gap-4">
      <app-perfil-de-usuario [grande]="false" />
      <app-lista-de-secciones [marcarActiva]="true" [conChevron]="false" (elegida)="fachada.seccion.set($event)" />
    </div>
    <div class="min-w-0" [class.min-[1600px]:col-span-2]="fachada.seccion() !== 'appearance'">
      <app-detalle-de-seccion [seccion]="fachada.seccion()" />
    </div>
    @if (fachada.seccion() === 'appearance') {
      <aside
        class="flex min-w-0 flex-col gap-3 col-start-2 min-[1600px]:col-start-auto min-[1600px]:sticky min-[1600px]:top-4"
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
