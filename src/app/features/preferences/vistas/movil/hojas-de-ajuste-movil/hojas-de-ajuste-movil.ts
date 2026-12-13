import { Component, inject } from '@angular/core';
import { PreferencesFachada } from '../../../preferences.fachada';
import { HojaDeSeleccionComponent } from '../hoja-de-seleccion/hoja-de-seleccion';

@Component({
  selector: 'app-hojas-de-ajuste-movil',
  imports: [HojaDeSeleccionComponent],
  templateUrl: './hojas-de-ajuste-movil.html',
  host: { class: 'contents' },
})
export class HojasDeAjusteMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
