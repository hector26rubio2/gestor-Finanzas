import { Component, inject, input } from '@angular/core';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PeopleFachada } from '../../people.fachada';
import { PersonaAbonosComponent } from '../abonos-de-persona/abonos-de-persona';
import { AvisoOtrasMonedasComponent } from '../aviso-otras-monedas/aviso-otras-monedas';
import { PersonaFichaComponent } from '../ficha-de-persona/ficha-de-persona';
import { PersonaHistorialComponent } from '../historial-de-persona/historial-de-persona';
import { IndicadoresDePersonasComponent } from '../indicadores-de-personas/indicadores-de-personas';
import { PersonasListaComponent } from '../lista-de-personas/lista-de-personas';

@Component({
  selector: 'fin-personas-en-zonas',
  imports: [
    AvisoOtrasMonedasComponent,
    GraficaDeSaldosComponent,
    IndicadoresDePersonasComponent,
    PersonaAbonosComponent,
    PersonaFichaComponent,
    PersonaHistorialComponent,
    PersonasListaComponent,
  ],
  host: { class: 'flex h-full min-h-0 min-w-0 flex-col gap-4', 'data-slot': 'personas-en-zonas' },
  template: `
    <fin-personas-indicadores class="min-h-[6.5rem] shrink-0 [&_fin-skeleton]:py-3" [columnas]="4" />
    <fin-personas-aviso-monedas class="shrink-0" />
    <div
      class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(18rem,1fr)_minmax(0,2fr)] grid-rows-[minmax(0,1fr)] gap-4"
      [class]="
        proporcion() === 'amplia'
          ? '[grid-template-columns:minmax(20rem,1fr)_minmax(0,2.4fr)]'
          : '[grid-template-columns:minmax(18rem,1fr)_minmax(0,2fr)]'
      "
    >
      <div
        class="relative flex min-h-0 min-w-0 flex-col overflow-y-auto"
        data-slot="zona-lista"
        data-tour="personas-tabla"
      >
        <fin-personas-lista
          class="shrink-0"
          [seleccionadaId]="fachada.personaElegidaId()"
          (elegir)="fachada.elegir($event.id)"
        />
      </div>
      <div class="grid min-h-0 min-w-0 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-4">
        <div class="relative flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto" data-slot="panel-de-ficha">
          <fin-persona-ficha class="min-h-48 shrink-0" [conHistorial]="false" />
          <fin-grafica-de-saldos
            class="min-h-72 flex-1"
            data-responsive-charts
            alto="fill"
            [titulo]="fachada.i18n.t('people.chart.balances')"
            [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
            [opcion]="fachada.balancesOption()"
            [conDatos]="fachada.hasBalances()"
            [vacio]="fachada.i18n.t('people.chart.empty')"
          />
        </div>
        <section class="relative flex min-h-0 min-w-0 flex-col gap-3" data-slot="panel-de-historial">
          <h2 class="shrink-0 text-base font-bold">{{ fachada.i18n.t('people.ficha.debts') }}</h2>
          @if (fachada.personaElegida()) {
            <div class="min-h-0 overflow-y-auto" data-slot="deudas-de-persona">
              <fin-persona-historial />
            </div>
            <fin-persona-abonos class="min-h-40 max-h-[50%]" />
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
})
export class PersonasEnZonasComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly proporcion = input<'normal' | 'amplia'>('normal');
}
