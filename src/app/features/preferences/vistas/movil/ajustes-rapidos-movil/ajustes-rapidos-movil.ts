import { Component, inject } from '@angular/core';
import { PreferencesFachada } from '../../../preferences.fachada';
import { FilaDeAjusteComponent } from '../fila-de-ajuste/fila-de-ajuste';

@Component({
  selector: 'app-ajustes-rapidos-movil',
  imports: [FilaDeAjusteComponent],
  templateUrl: './ajustes-rapidos-movil.html',
  host: { class: 'block', 'data-slot': 'ajustes-rapidos' },
})
export class AjustesRapidosMovilComponent {
  protected readonly fachada = inject(PreferencesFachada);
}
