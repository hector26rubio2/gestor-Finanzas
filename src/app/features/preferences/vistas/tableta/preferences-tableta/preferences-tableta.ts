import { Component, inject } from '@angular/core';
import { PreferencesFachada } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';
import { PreferenciasTabletaAparienciaComponent } from '../preferencias-tableta-apariencia/preferencias-tableta-apariencia';
import { PreferenciasTabletaSeccionesComponent } from '../preferencias-tableta-secciones/preferencias-tableta-secciones';

@Component({
  selector: 'app-preferences-tableta',
  imports: [
    DetalleDeSeccionComponent,
    PerfilDeUsuarioComponent,
    PreferenciasTabletaAparienciaComponent,
    PreferenciasTabletaSeccionesComponent,
  ],
  host: {
    class: 'min-w-0',
    '[class]': "fachada.horizontal() ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'preferencias-tableta',
  },
  template: `
    <div
      class="grid min-w-0 items-start gap-6"
      [class]="
        fachada.horizontal()
          ? 'h-full min-h-0 grid-cols-[16rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'
          : 'grid-cols-[4.5rem_minmax(0,1fr)] min-[768px]:grid-cols-[12rem_minmax(0,1fr)]'
      "
      [attr.data-orientacion]="fachada.orientacion()"
    >
      <aside
        class="sticky top-4 grid min-w-0 content-start gap-4 rounded-card bg-card p-3 shadow-card"
        [class]="fachada.horizontal() ? 'max-h-full overflow-y-auto' : ''"
      >
        @if (fachada.horizontal()) {
          <app-perfil-de-usuario [sinBorde]="true" [grande]="false" />
        }
        <app-preferencias-tableta-secciones />
      </aside>
      <section
        class="grid min-w-0 content-start gap-4"
        [class]="fachada.horizontal() ? 'h-full min-h-0 overflow-y-auto' : ''"
        [attr.aria-label]="fachada.tituloDeSeccion()"
        data-slot="seccion-abierta"
      >
        <h2 class="px-1 text-2xl font-bold">{{ fachada.tituloDeSeccion() }}</h2>
        @if (fachada.seccion() === 'appearance') {
          <app-preferencias-tableta-apariencia />
        } @else {
          <app-detalle-de-seccion
            class="[&_[data-slot=card]]:rounded-card [&_[data-slot=card]]:shadow-card [&_[data-slot=card]]:ring-0"
            [seccion]="fachada.seccion()"
          />
        }
      </section>
    </div>
  `,
})
export class PreferencesTabletaComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
