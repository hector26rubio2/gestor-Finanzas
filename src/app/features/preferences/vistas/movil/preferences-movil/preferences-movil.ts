import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../../preferences.fachada';
import { DetalleDeSeccionComponent } from '../../../componentes/detalle-de-seccion/detalle-de-seccion';
import { ListaDeSeccionesComponent } from '../../../componentes/lista-de-secciones/lista-de-secciones';
import { PerfilDeUsuarioComponent } from '../../../componentes/perfil-de-usuario/perfil-de-usuario';
import { AjustesRapidosMovilComponent } from '../ajustes-rapidos-movil/ajustes-rapidos-movil';
import { HojaDeTemaComponent } from '../hoja-de-tema/hoja-de-tema';
import { HojasDeAjusteMovilComponent } from '../hojas-de-ajuste-movil/hojas-de-ajuste-movil';

@Component({
  selector: 'app-preferences-movil',
  imports: [
    AjustesRapidosMovilComponent,
    DetalleDeSeccionComponent,
    HlmButton,
    HojaComponent,
    HojaDeTemaComponent,
    HojasDeAjusteMovilComponent,
    IconComponent,
    ListaDeSeccionesComponent,
    PerfilDeUsuarioComponent,
  ],
  templateUrl: './preferences-movil.html',
  host: {
    class:
      'flex min-w-0 flex-col gap-5 min-[600px]:grid min-[600px]:grid-cols-2 min-[600px]:items-start min-[600px]:gap-x-6',
    'data-slot': 'preferencias-movil',
  },
})
export class PreferencesMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
