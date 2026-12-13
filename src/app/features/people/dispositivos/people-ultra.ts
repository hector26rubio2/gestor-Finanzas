import { Component, inject } from '@angular/core';
import type { Person } from '@core/state';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { PersonaFichaComponent } from '../partes/ficha-de-persona';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PersonaHistorialComponent } from '../partes/historial-de-persona';
import { IndicadoresDePersonasComponent } from '../partes/indicadores-de-personas';
import { PersonasListaComponent } from '../partes/lista-de-personas';

@Component({
  selector: 'app-people-ultra',
  imports: [
    AvisoOtrasMonedasComponent,
    PersonaFichaComponent,
    PersonaHistorialComponent,
    GraficaDeSaldosComponent,
    IndicadoresDePersonasComponent,
    PersonasListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-personas-indicadores [columnas]="4" />
      <fin-personas-aviso-monedas />
      <div class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,4fr)_minmax(0,4fr)_minmax(0,4fr)]">
        <fin-personas-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="elegir($event)" />
        <div class="grid min-w-0 gap-4" data-slot="panel-de-ficha">
          <fin-persona-ficha [conHistorial]="false" />
          <fin-grafica-de-saldos
            data-responsive-charts
            [titulo]="fachada.i18n.t('people.chart.balances')"
            [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
            [opcion]="fachada.balancesOption()"
            [conDatos]="fachada.hasBalances()"
            [vacio]="fachada.i18n.t('people.chart.empty')"
          />
        </div>
        <section class="grid min-w-0 gap-3" data-slot="panel-de-historial">
          <h2 class="text-base font-bold">{{ fachada.i18n.t('people.ficha.debts') }}</h2>
          @if (fachada.personaElegida()) {
            <fin-persona-historial />
          } @else {
            <p
              class="rounded-card border border-border bg-card p-6 text-center text-sm text-muted-foreground shadow-card"
            >
              {{ fachada.i18n.t('people.ficha.empty') }}
            </p>
          }
        </section>
      </div>
    </div>
  `,
  host: { class: 'block min-w-0 flex-1', 'data-slot': 'personas-ultra' },
})
export class PeopleUltraComponent {
  protected readonly fachada = inject(PeopleFachada);

  protected elegir(persona: Person): void {
    this.fachada.elegir(persona.id);
  }
}
