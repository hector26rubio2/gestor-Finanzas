import { Component, computed, inject } from '@angular/core';
import { PreferencesFachada } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { SeccionDeCategoriasComponent } from '../../../componentes/seccion-de-categorias/seccion-de-categorias';
import { PreferenciasTabletaAparienciaComponent } from '../preferencias-tableta-apariencia/preferencias-tableta-apariencia';
import { PreferenciasTabletaSeccionesComponent } from '../preferencias-tableta-secciones/preferencias-tableta-secciones';

@Component({
  selector: 'app-preferences-tableta',
  imports: [
    DetalleDeSeccionComponent,
    SeccionDeCategoriasComponent,
    PreferenciasTabletaAparienciaComponent,
    PreferenciasTabletaSeccionesComponent,
  ],
  host: {
    class: 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    'data-slot': 'preferencias-tableta',
  },
  template: `
    <div
      class="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-3"
      [attr.data-orientacion]="fachada.orientacion()"
    >
      <aside class="grid min-h-0 min-w-0 content-start rounded-card border border-border bg-card p-1.5">
        <app-preferencias-tableta-secciones [seleccionada]="seccionVisible().id" />
      </aside>
      <section
        class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-card border border-border bg-card"
        [attr.aria-label]="tituloVisible()"
        data-slot="seccion-abierta"
      >
        <h2 class="shrink-0 border-b border-border px-3 py-2.5 text-lg font-bold">{{ tituloVisible() }}</h2>
        <div
          class="flex min-h-0 min-w-0 flex-1 flex-col p-2.5"
          [class]="
            seccionVisible().id === 'appearance' || seccionVisible().id === 'categories'
              ? 'overflow-hidden'
              : 'overflow-y-auto overscroll-contain'
          "
          data-slot="preferencias-contenido-desplazable"
        >
          @if (seccionVisible().id === 'appearance') {
            <app-preferencias-tableta-apariencia />
          } @else if (seccionVisible().id === 'categories') {
            <app-seccion-de-categorias [ajusteTableta]="true" />
          } @else {
            <app-detalle-de-seccion
              class="[&_[data-slot=card]]:rounded-card [&_[data-slot=card]]:shadow-card [&_[data-slot=card]]:ring-0"
              [seccion]="$any(seccionVisible().id)"
            />
          }
        </div>
      </section>
    </div>
  `,
})
export class PreferencesTabletaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly seccionVisible = computed(() => {
    const secciones = this.fachada.secciones();
    return secciones.find((item) => item.id === this.fachada.seccion()) ?? secciones[0];
  });
  protected readonly tituloVisible = computed(() => this.fachada.i18n.t(this.seccionVisible().label));
}
