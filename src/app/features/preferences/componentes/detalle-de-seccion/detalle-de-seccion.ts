import { Component, input } from '@angular/core';
import type { Seccion } from '../../preferences.fachada';
import { PrivacySectionComponent } from '../privacy-section/privacy-section';
import { ConfigurarConsultaOffline } from '../configurar-consulta-offline/configurar-consulta-offline';
import { ThemeStudioComponent } from '../theme-studio/theme-studio';
import { SeccionDeCategoriasComponent } from '../seccion-de-categorias/seccion-de-categorias';
import { SeccionDeDatosComponent } from '../seccion-de-datos/seccion-de-datos';
import { SeccionDeMiembrosComponent } from '../seccion-de-miembros/seccion-de-miembros';
import { SeccionDeTutorialComponent } from '../seccion-de-tutorial/seccion-de-tutorial';
import { VersionDeLaAppComponent } from '../version-de-la-app/version-de-la-app';

@Component({
  selector: 'app-detalle-de-seccion',
  imports: [
    PrivacySectionComponent,
    ConfigurarConsultaOffline,
    SeccionDeCategoriasComponent,
    SeccionDeDatosComponent,
    SeccionDeMiembrosComponent,
    SeccionDeTutorialComponent,
    ThemeStudioComponent,
    VersionDeLaAppComponent,
  ],
  host: {
    class: 'grid min-w-0 grid-cols-1 items-stretch gap-4 @3xl:grid-cols-2 @3xl:[&>*:only-child]:col-span-full',
    'data-slot': 'detalle-de-seccion',
  },
  template: `
    @switch (seccion()) {
      @case ('studio') {
        <fin-theme-studio [plano]="plano()" />
      }
      @case ('organization') {
        <app-seccion-de-miembros [plano]="plano()" />
      }
      @case ('categories') {
        <app-seccion-de-categorias [plano]="plano()" />
      }
      @case ('data') {
        <app-seccion-de-datos [plano]="plano()" />
        <app-version-de-la-app [plano]="plano()" />
      }
      @case ('privacy') {
        <app-privacy-section [plano]="plano()" />
        <fin-configurar-consulta-offline />
      }
      @case ('tutorial') {
        <app-seccion-de-tutorial
          [plano]="plano()"
          [amplio]="amplio()"
          [class]="amplio() ? 'h-[calc(100dvh-8rem)] [@media(max-height:599px)]:h-auto' : ''"
        />
      }
    }
  `,
})
export class DetalleDeSeccionComponent {
  readonly seccion = input.required<Seccion>();
  readonly plano = input(false);
  readonly amplio = input(false);
}
