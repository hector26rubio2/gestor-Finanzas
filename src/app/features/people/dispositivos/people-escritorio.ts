import { Component, inject } from '@angular/core';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { PersonaFichaComponent } from '../partes/ficha-de-persona';
import { PersonasGraficaComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDePersonasComponent } from '../partes/indicadores-de-personas';
import { PersonasTablaComponent } from '../partes/tabla-de-personas';

@Component({
  selector: 'app-people-escritorio',
  imports: [
    AvisoOtrasMonedasComponent,
    PersonaFichaComponent,
    PersonasGraficaComponent,
    IndicadoresDePersonasComponent,
    PersonasTablaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-personas-indicadores [columnas]="4" />
      <fin-personas-aviso-monedas />
      <div class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,8fr)_minmax(0,4fr)]">
        <fin-personas-tabla />
        <div class="grid min-w-0 gap-4" data-slot="panel-lateral">
          <fin-personas-grafica data-responsive-charts />
          <fin-persona-ficha />
        </div>
      </div>
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-escritorio' },
})
export class PeopleEscritorioComponent {
  protected readonly fachada = inject(PeopleFachada);
}
