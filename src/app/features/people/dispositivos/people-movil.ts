import { Component, inject, signal } from '@angular/core';
import type { Person } from '@core/state';
import { HojaComponent } from '@ui/hoja';
import { IndicadorComponent } from '@ui/indicador';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PersonaFichaMovilComponent } from '../partes/ficha-de-persona-movil';
import { PersonasListaMovilComponent } from '../partes/lista-de-personas-movil';

@Component({
  selector: 'app-people-movil',
  imports: [
    HojaComponent,
    TarjetaDestacadaComponent,
    AvisoOtrasMonedasComponent,
    PersonaFichaMovilComponent,
    GraficaDeSaldosComponent,
    IndicadorComponent,
    PersonasListaMovilComponent,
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
            <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
            <dd class="text-sm font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwed()) }}</dd>
          </div>
          <div>
            <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
            <dd class="text-sm font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwing()) }}</dd>
          </div>
        </dl>
      </fin-tarjeta-destacada>
      <fin-personas-aviso-monedas />
      <fin-personas-lista-movil [seleccionadaId]="fachada.personaElegidaId()" (elegir)="abrir($event)" />
      <fin-grafica-de-saldos
        data-responsive-charts
        [titulo]="fachada.i18n.t('people.chart.balances')"
        [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
        [opcion]="fachada.balancesOption()"
        [conDatos]="fachada.hasBalances()"
        [vacio]="fachada.i18n.t('people.chart.empty')"
      />
      <section
        data-slot="indicadores"
        class="grid grid-cols-2 gap-3"
        [attr.aria-label]="fachada.i18n.t('people.overview.title')"
      >
        <fin-indicador
          [etiqueta]="fachada.i18n.t('people.kpi.count.label')"
          icono="people"
          disposicion="apilada"
          [valor]="fachada.store.data().people.length.toString()"
          [pista]="fachada.i18n.t('people.kpi.count.hint')"
        />
        <fin-indicador
          [etiqueta]="fachada.i18n.t('people.kpi.slowest.label')"
          icono="clock"
          tono="aviso"
          disposicion="apilada"
          [valor]="fachada.slowestPayer().name"
          [pista]="fachada.i18n.t(fachada.slowestPayer().hintKey, { days: fachada.slowestPayer().days })"
        />
      </section>
    </div>
    <fin-hoja [(abierta)]="hojaAbierta" [titulo]="fachada.i18n.t('workspace.inspector.title.person')">
      <fin-persona-ficha-movil />
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-movil' },
})
export class PeopleMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
  protected readonly hojaAbierta = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.fachada.can(this.fachada.P.personas.crear)
        ? {
            icono: 'plus',
            etiqueta: this.fachada.i18n.t('workspace.actions.newPerson'),
            ejecutar: () => this.fachada.store.form.set({ kind: 'person' }),
          }
        : null,
    );
  }

  protected abrir(persona: Person): void {
    this.fachada.elegir(persona.id);
    this.hojaAbierta.set(true);
  }
}
