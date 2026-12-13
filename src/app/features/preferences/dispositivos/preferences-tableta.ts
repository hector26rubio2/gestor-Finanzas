import { Component, computed, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { PreferencesFachada } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';
import { PreferenciasTabletaAparienciaComponent } from './tableta/preferencias-tableta-apariencia';
import { PreferenciasTabletaSeccionesComponent } from './tableta/preferencias-tableta-secciones';

@Component({
  selector: 'app-preferences-tableta',
  imports: [
    DetalleDeSeccionComponent,
    PerfilDeUsuarioComponent,
    PreferenciasTabletaAparienciaComponent,
    PreferenciasTabletaSeccionesComponent,
  ],
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-tableta' },
  template: `
    <div
      class="grid min-w-0 items-start gap-6"
      [class]="
        horizontal()
          ? 'grid-cols-[16rem_minmax(0,1fr)]'
          : 'grid-cols-[4.5rem_minmax(0,1fr)] min-[768px]:grid-cols-[12rem_minmax(0,1fr)]'
      "
      [attr.data-orientacion]="orientacion()"
    >
      <aside class="sticky top-4 grid min-w-0 content-start gap-4 rounded-card bg-card p-3 shadow-card">
        @if (horizontal()) {
          <app-perfil-de-usuario [sinBorde]="true" [grande]="false" />
        }
        <app-preferencias-tableta-secciones />
      </aside>
      <section
        class="grid min-w-0 content-start gap-4"
        [attr.aria-label]="tituloDeSeccion()"
        data-slot="seccion-abierta"
      >
        <h2 class="px-1 text-2xl font-bold">{{ tituloDeSeccion() }}</h2>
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
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly tituloDeSeccion = computed(() => {
    const actual = this.fachada.secciones().find((item) => item.id === this.fachada.seccion());
    return actual ? this.fachada.i18n.t(actual.label) : '';
  });
}
