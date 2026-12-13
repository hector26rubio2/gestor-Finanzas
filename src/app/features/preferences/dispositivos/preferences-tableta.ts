import { Component, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { PreferencesFachada } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../partes/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';
import { PreferencesMovilComponent } from './preferences-movil';

@Component({
  selector: 'app-preferences-tableta',
  imports: [DetalleDeSeccionComponent, ListaDeSeccionesComponent, PerfilDeUsuarioComponent, PreferencesMovilComponent],
  host: { class: 'block min-w-0', 'data-slot': 'preferencias-tableta' },
  template: `
    @if (pantalla.tamano() === 'medio') {
      <app-preferences-movil />
    } @else {
      <div class="grid min-w-0 grid-cols-[18rem_minmax(0,1fr)] items-start gap-6">
        <div class="sticky top-4 flex min-w-0 flex-col gap-4">
          <app-perfil-de-usuario [sinBorde]="true" />
          <app-lista-de-secciones
            [movil]="true"
            [marcarActiva]="true"
            [conChevron]="false"
            (elegida)="fachada.seccion.set($event)"
          />
        </div>
        <app-detalle-de-seccion
          class="[&_[data-slot=card]]:rounded-card [&_[data-slot=card]]:shadow-card [&_[data-slot=card]]:ring-0"
          [seccion]="fachada.seccion()"
        />
      </div>
    }
  `,
})
export class PreferencesTabletaComponent {
  protected readonly fachada = inject(PreferencesFachada);
  protected readonly pantalla = inject(Pantalla);
}
