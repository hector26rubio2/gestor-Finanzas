import { Component, inject } from '@angular/core';
import { SkeletonComponent } from '@ui/skeleton';
import { HojaComponent } from '@ui/hoja';
import { IndicadorComponent } from '@ui/indicador';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { PeopleFachada } from '../../../people.fachada';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { GraficaDeSaldosComponent } from '@shared/graficas/grafica-de-saldos/grafica-de-saldos';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { PersonasListaComponent } from '../../../componentes/lista-de-personas/lista-de-personas';

@Component({
  selector: 'app-people-movil',
  imports: [
    HojaComponent,
    TarjetaDestacadaComponent,
    AvisoOtrasMonedasComponent,
    PersonaFichaComponent,
    GraficaDeSaldosComponent,
    IndicadorComponent,
    PersonasListaComponent,
    SkeletonComponent,
  ],
  template: `
    @if (fachada.posicionesListas()) {
      <div class="grid min-w-0 gap-4 pb-4">
        @if (fachada.puedeVerDeudas() || fachada.puedeVerObligaciones()) {
          <fin-tarjeta-destacada
            data-slot="resumen-de-personas"
            [etiqueta]="
              fachada.i18n.t(
                fachada.puedeVerDeudas() && fachada.puedeVerObligaciones()
                  ? 'people.summary.net'
                  : fachada.puedeVerDeudas()
                    ? 'people.kpi.owed.label'
                    : 'people.kpi.owing.label'
              )
            "
            [cifra]="
              fachada.dinero(
                fachada.puedeVerDeudas() && fachada.puedeVerObligaciones()
                  ? fachada.neto()
                  : fachada.puedeVerDeudas()
                    ? fachada.peopleOwed()
                    : fachada.peopleOwing()
              )
            "
          >
            <dl class="mt-3 grid min-w-0 grid-cols-2 gap-3 text-xs [&>div]:min-w-0 [&_dd]:[overflow-wrap:anywhere]">
              @if (fachada.puedeVerDeudas()) {
                <div>
                  <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owed.label') }}</dt>
                  <dd class="text-sm font-bold tabular-nums">{{ fachada.dinero(fachada.peopleOwed()) }}</dd>
                </div>
              }
              @if (fachada.puedeVerObligaciones()) {
                <div>
                  <dt class="text-white/75">{{ fachada.i18n.t('people.kpi.owing.label') }}</dt>
                  <dd class="text-sm font-bold tabular-nums">{{ fachada.dinero(fachada.peopleOwing()) }}</dd>
                </div>
              }
            </dl>
          </fin-tarjeta-destacada>
        }
        @if (fachada.puedeVerDeudas() && fachada.puedeVerObligaciones()) {
          <fin-personas-aviso-monedas />
        }
        <fin-personas-lista
          variante="movil"
          [seleccionadaId]="fachada.personaElegidaId()"
          (elegir)="fachada.elegirEnVertical($event.id)"
        />
        @if (fachada.posicionesListas()) {
          @if (fachada.puedeVerDeudas() && fachada.puedeVerObligaciones()) {
            <fin-grafica-de-saldos
              data-responsive-charts
              [titulo]="fachada.i18n.t('people.chart.balances')"
              [descripcion]="fachada.i18n.t('people.chart.balancesHint')"
              [opcion]="fachada.balancesOption()"
              [conDatos]="fachada.hasBalances()"
              [vacio]="fachada.i18n.t('people.chart.empty')"
            />
          }
          <section
            data-slot="indicadores"
            class="grid grid-cols-2 gap-3"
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
        }
      </div>
    } @else {
      <div class="grid gap-4 pb-4">
        <fin-skeleton tipo="kpi" />
        <fin-skeleton tipo="lista" [filas]="4" />
      </div>
    }
    <fin-hoja [(abierta)]="fachada.panelAbierto" [titulo]="fachada.i18n.t('workspace.inspector.title.person')">
      <fin-persona-ficha variante="movil" />
    </fin-hoja>
  `,
  host: { class: 'block min-w-0', 'data-slot': 'personas-movil' },
})
export class PeopleMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
}
