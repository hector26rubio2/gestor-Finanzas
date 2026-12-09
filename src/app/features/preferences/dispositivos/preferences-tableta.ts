import { Component, inject } from '@angular/core';
import { PreferencesFachada } from '../preferences-fachada';
import { DetalleDeSeccionComponent } from '../partes/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../partes/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../partes/perfil-de-usuario';

@Component({
  selector: 'app-preferences-tableta',
  imports: [DetalleDeSeccionComponent, ListaDeSeccionesComponent, PerfilDeUsuarioComponent],
  host: {
    class:
      'grid min-w-0 grid-cols-[minmax(10rem,0.65fr)_minmax(0,1.35fr)] min-[1024px]:grid-cols-[18rem_minmax(0,1fr)] items-start gap-4',
    'data-slot': 'preferencias-tableta',
  },
  template: `
    <div class="sticky top-4 flex min-w-0 flex-col gap-4">
      <app-perfil-de-usuario />
      <app-lista-de-secciones [marcarActiva]="true" [conChevron]="false" (elegida)="fachada.seccion.set($event)" />
    </div>
    <app-detalle-de-seccion [seccion]="fachada.seccion()" />
  `,
})
export class PreferencesTabletaComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
