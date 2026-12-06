import { Component, inject } from '@angular/core';
import type { Person } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { PersonaFichaComponent } from '../partes/ficha-de-persona';
import { PersonasGraficaComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDePersonasComponent } from '../partes/indicadores-de-personas';
import { PersonasListaComponent } from '../partes/lista-de-personas';

@Component({
  selector: 'app-people-tableta',
  imports: [
    CarruselPaginasComponent,
    PaginaDirective,
    TarjetaDestacadaComponent,
    AvisoOtrasMonedasComponent,
    PersonaFichaComponent,
    PersonasGraficaComponent,
    IndicadoresDePersonasComponent,
    PersonasListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-4 pb-4">
      <fin-tarjeta-destacada
        data-slot="resumen-de-personas"
        [etiqueta]="fachada.i18n.t('people.summary.net')"
        [cifra]="fachada.store.money(fachada.neto())"
      >
        <dl class="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt class="opacity-90">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
            <dd class="text-sm font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwed()) }}</dd>
          </div>
          <div>
            <dt class="opacity-90">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
            <dd class="text-sm font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwing()) }}</dd>
          </div>
        </dl>
      </fin-tarjeta-destacada>
      <fin-personas-aviso-monedas />
      <div class="grid min-w-0 items-start gap-4 [grid-template-columns:minmax(0,5fr)_minmax(0,6fr)]">
        <fin-personas-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="elegir($event)" />
        <div class="grid min-w-0 gap-4" data-slot="panel-de-ficha">
          <fin-persona-ficha />
          <section data-slot="graficas" data-responsive-charts class="min-w-0">
            <fin-carrusel-paginas
              [ariaLabel]="fachada.i18n.t('people.carousel.charts')"
              [etiquetas]="[fachada.i18n.t('people.chart.balances'), fachada.i18n.t('people.carousel.summary')]"
            >
              <fin-personas-grafica finPagina class="p-1" />
              <fin-personas-indicadores finPagina class="p-1" />
            </fin-carrusel-paginas>
          </section>
        </div>
      </div>
    </div>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-tableta' },
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);

  protected elegir(persona: Person): void {
    this.fachada.elegir(persona.id);
  }
}
