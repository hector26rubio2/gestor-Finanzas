import { Component, inject, signal } from '@angular/core';
import type { Person } from '@core/state';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { HojaComponent } from '@ui/hoja';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { PersonaFichaComponent } from '../partes/ficha-de-persona';
import { PersonasGraficaComponent } from '../partes/grafica-de-saldos';
import { IndicadoresDePersonasComponent } from '../partes/indicadores-de-personas';
import { PersonasListaComponent } from '../partes/lista-de-personas';

@Component({
  selector: 'app-people-movil',
  imports: [
    CarruselPaginasComponent,
    PaginaDirective,
    HojaComponent,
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
      <fin-personas-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="abrir($event)" />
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
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="fachada.personaElegida()?.name ?? ''">
      <fin-persona-ficha />
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-movil' },
})
export class PeopleMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
  protected readonly hojaAbierta = signal(false);

  protected abrir(persona: Person): void {
    this.fachada.elegir(persona.id);
    this.hojaAbierta.set(true);
  }
}
