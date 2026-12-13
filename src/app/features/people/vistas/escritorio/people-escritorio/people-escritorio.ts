import { Component, inject } from '@angular/core';
import { PeopleFachada } from '../../../people.fachada';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { IndicadoresDePersonasComponent } from '../../../componentes/indicadores-de-personas/indicadores-de-personas';
import { PersonasTablaComponent } from '../../../componentes/tabla-de-personas/tabla-de-personas';

@Component({
  selector: 'app-people-escritorio',
  imports: [
    AvisoOtrasMonedasComponent,
    PersonaFichaComponent,
    GraficaDeSaldosComponent,
    IndicadoresDePersonasComponent,
    PersonasTablaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-personas-indicadores [columnas]="4" />
      <fin-personas-aviso-monedas />
      <fin-personas-tabla />
      <div
        class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,1fr)_minmax(0,1fr)]"
        data-slot="panel-lateral"
      >
        <fin-grafica-de-saldos
          data-responsive-charts
          [titulo]="fachada.i18n.t('people.chart.balances')"
          [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
          [opcion]="fachada.balancesOption()"
          [conDatos]="fachada.hasBalances()"
          [vacio]="fachada.i18n.t('people.chart.empty')"
        />
        <fin-persona-ficha />
      </div>
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-escritorio' },
})
export class PeopleEscritorioComponent {
  protected readonly fachada = inject(PeopleFachada);
}
