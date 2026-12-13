import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import type { Person } from '@core/state';
import { IndicadorComponent } from '@ui/indicador';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../../../people.fachada';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PersonasTabletaFichaComponent } from '../personas-tableta-ficha/personas-tableta-ficha';
import { PersonasTabletaListaComponent } from '../personas-tableta-lista/personas-tableta-lista';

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
    <div class="grid min-w-0 gap-5 pb-4" [attr.data-orientacion]="fachada.orientacion()">
      <div class="grid min-w-0 items-stretch gap-4" [class]="fachada.horizontal() ? 'grid-cols-2' : 'grid-cols-1'">
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
          data-slot="resumen-de-personas"
          [etiqueta]="fachada.i18n.t('people.summary.net')"
          [cifra]="fachada.dinero(fachada.neto())"
        >
          <dl class="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
              <dd class="text-base font-bold tabular-nums">{{ fachada.dinero(fachada.peopleOwed()) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
              <dd class="text-base font-bold tabular-nums">{{ fachada.dinero(fachada.peopleOwing()) }}</dd>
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
            [valor]="fachada.cantidadDePersonas().toString()"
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
      @if (fachada.horizontal()) {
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
    @if (!fachada.horizontal() && fachada.panelAbierto() && fachada.personaElegida()) {
      <div
        class="fixed inset-0 z-40 bg-foreground/30"
        data-slot="velo-del-panel"
        aria-hidden="true"
        (click)="fachada.cerrarPanel()"
      ></div>
      <section
        #panelLateral
        role="region"
        tabindex="-1"
        class="fixed inset-y-0 end-0 z-50 w-[420px] max-w-full overflow-y-auto bg-card p-6 shadow-card outline-none"
        data-slot="panel-lateral"
        [attr.aria-label]="fachada.i18n.t('people.tablet.detail.label')"
        (keydown.escape)="fachada.cerrarPanel()"
      >
        <app-personas-tableta-ficha [conCierre]="true" (cerrar)="fachada.cerrarPanel()" />
      </section>
    }
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-tableta' },
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panelLateral');

  constructor() {
    effect(() => {
      if (this.fachada.panelAbierto()) queueMicrotask(() => this.panel()?.nativeElement.focus({ preventScroll: true }));
    });
  }

  protected elegir(persona: Person): void {
    if (this.fachada.horizontal()) this.fachada.elegir(persona.id);
    else this.fachada.elegirEnVertical(persona.id);
  }
}
