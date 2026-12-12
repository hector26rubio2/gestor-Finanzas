import { Component, computed, effect, inject, signal } from '@angular/core';
import type { Person } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { HojaComponent } from '@ui/hoja';
import { IndicadorComponent } from '@ui/indicador';
import { Pantalla } from '@ui/pantalla';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { PersonaFichaMovilComponent } from '../partes/ficha-de-persona-movil';
import { PersonasGraficaComponent } from '../partes/grafica-de-saldos';
import { PersonasListaMovilComponent } from '../partes/lista-de-personas-movil';

@Component({
  selector: 'app-people-tableta',
  imports: [
    HojaComponent,
    IndicadorComponent,
    TarjetaDestacadaComponent,
    AvisoOtrasMonedasComponent,
    PersonaFichaMovilComponent,
    PersonasGraficaComponent,
    PersonasListaMovilComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-5 pb-4">
      <div class="grid min-w-0 items-stretch gap-4" [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'">
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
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
        <section
          data-slot="indicadores"
          class="grid min-w-0 grid-cols-2 items-stretch gap-3"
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
      <fin-personas-aviso-monedas />
      <div
        class="grid min-w-0 items-start gap-4"
        [class]="horizontal() ? '[grid-template-columns:minmax(0,5fr)_minmax(0,6fr)]' : 'grid-cols-1'"
      >
        <fin-personas-lista-movil [seleccionadaId]="fachada.personaElegidaId()" (elegir)="elegir($event)" />
        <div class="grid min-w-0 gap-4" data-slot="panel-de-ficha">
          @if (horizontal()) {
            <div class="rounded-card bg-card p-4 shadow-card"><fin-persona-ficha-movil /></div>
          }
          <fin-personas-grafica
            data-responsive-charts
            class="[&_[hlmCard]]:border-transparent [&_[hlmCard]]:shadow-card"
          />
        </div>
      </div>
    </div>
    @if (!horizontal()) {
      <fin-hoja [(abierta)]="fichaAbierta" [titulo]="fachada.i18n.t('workspace.inspector.title.person')">
        <fin-persona-ficha-movil />
      </fin-hoja>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-tableta' },
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');
  protected readonly fichaAbierta = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.fachada.can(this.fachada.P.personas.crear)
        ? {
            icono: 'more',
            etiqueta: this.fachada.i18n.t('workspace.actions.more'),
            ejecutar: () => undefined,
            tour: 'personas-nueva',
            opciones: [
              {
                icono: 'plus',
                etiqueta: this.fachada.i18n.t('workspace.actions.newPerson'),
                ejecutar: () => this.fachada.store.form.set({ kind: 'person' }),
              },
              {
                icono: 'plus',
                etiqueta: this.fachada.i18n.t('workspace.actions.newInstitution'),
                ejecutar: () => this.fachada.store.form.set({ kind: 'person', personKind: 'institution' }),
              },
            ],
          }
        : null,
    );
    effect(() => {
      const primera = this.fachada.personasVisibles()[0];
      if (this.horizontal() && !this.fachada.personaElegidaId() && primera) this.fachada.elegir(primera.id);
    });
  }

  protected elegir(persona: Person): void {
    this.fachada.elegir(persona.id);
    if (!this.horizontal()) this.fichaAbierta.set(true);
  }
}
