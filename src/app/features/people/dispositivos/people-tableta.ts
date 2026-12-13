import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import type { Person } from '@core/state';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IndicadorComponent } from '@ui/indicador';
import { Pantalla } from '@ui/pantalla';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../people-fachada';
import { AvisoOtrasMonedasComponent } from '../partes/aviso-otras-monedas';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PersonasTabletaFichaComponent } from './tableta/personas-tableta-ficha';
import { PersonasTabletaListaComponent } from './tableta/personas-tableta-lista';

@Component({
  selector: 'app-people-tableta',
  imports: [
    IndicadorComponent,
    TarjetaDestacadaComponent,
    AvisoOtrasMonedasComponent,
    PersonasTabletaFichaComponent,
    GraficaDeSaldosComponent,
    PersonasTabletaListaComponent,
  ],
  template: `
    <div class="grid min-w-0 gap-5 pb-4" [attr.data-orientacion]="orientacion()">
      <div class="grid min-w-0 items-stretch gap-4" [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'">
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
          data-slot="resumen-de-personas"
          [etiqueta]="fachada.i18n.t('people.summary.net')"
          [cifra]="fachada.store.money(fachada.neto())"
        >
          <dl class="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
              <dd class="text-base font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwed()) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
              <dd class="text-base font-bold tabular-nums">{{ fachada.store.money(fachada.peopleOwing()) }}</dd>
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
      @if (horizontal()) {
        <div
          class="grid min-w-0 grid-cols-[minmax(0,22rem)_minmax(0,1fr)] items-start gap-5"
          data-slot="personas-horizontal"
        >
          <app-personas-tableta-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="elegir($event)" />
          <section
            role="region"
            class="sticky top-4 max-h-[calc(100dvh-2rem)] min-w-0 overflow-y-auto rounded-card bg-card p-6 shadow-card"
            data-slot="panel-de-ficha"
            [attr.aria-label]="fachada.i18n.t('people.tablet.detail.label')"
          >
            <app-personas-tableta-ficha />
          </section>
        </div>
      } @else {
        <app-personas-tableta-lista
          data-slot="personas-vertical"
          [ancha]="true"
          [seleccionadaId]="fachada.personaElegidaId()"
          (elegir)="elegir($event)"
        />
      }
      <fin-grafica-de-saldos
        data-responsive-charts
        class="[&_[hlmCard]]:border-transparent [&_[hlmCard]]:shadow-card"
        [titulo]="fachada.i18n.t('people.chart.balances')"
        [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
        [opcion]="fachada.balancesOption()"
        [conDatos]="fachada.hasBalances()"
        [vacio]="fachada.i18n.t('people.chart.empty')"
      />
    </div>
    @if (!horizontal() && fichaAbierta() && fachada.personaElegida()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="fachada.i18n.t('people.tablet.detail.label')"
        (keydown.escape)="cerrarPanel()"
      >
        <app-personas-tableta-ficha [conCierre]="true" (cerrar)="cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-tableta' },
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);
  private readonly pantalla = inject(Pantalla);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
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
      if (this.fichaAbierta()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
    effect(() => {
      const primera = this.fachada.personasVisibles()[0];
      if (this.horizontal() && !this.fachada.personaElegidaId() && primera) this.fachada.elegir(primera.id);
    });
  }

  protected elegir(persona: Person): void {
    this.fachada.elegir(persona.id);
    if (!this.horizontal()) this.fichaAbierta.set(true);
  }

  protected cerrarPanel(): void {
    this.fichaAbierta.set(false);
    this.fachada.soltar();
  }
}
