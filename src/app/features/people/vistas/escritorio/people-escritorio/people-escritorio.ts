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
    <div class="flex h-full min-h-0 min-w-0 flex-col gap-4">
      <fin-personas-indicadores class="shrink-0" [columnas]="4" />
      <fin-personas-aviso-monedas class="shrink-0" />
      <div
        class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-4 [grid-template-columns:minmax(0,1fr)_minmax(24rem,28rem)]"
      >
        <div class="relative flex min-h-0 min-w-0 flex-col overflow-y-auto" data-slot="zona-tabla">
          <fin-personas-tabla />
        </div>
        <div
          class="relative grid min-h-0 min-w-0 content-start gap-4 self-stretch overflow-y-auto"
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
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'personas-escritorio' },
})
export class PeopleEscritorioComponent {
  protected readonly fachada = inject(PeopleFachada);
}
