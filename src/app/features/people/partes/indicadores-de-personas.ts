import { Component, inject, input } from '@angular/core';
import { P } from '@core/session';
import { IndicadorComponent } from '@ui/indicador';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PeopleFachada } from '../people-fachada';

@Component({
  selector: 'fin-personas-indicadores',
  imports: [IndicadorComponent, ZonaDeCargaComponent],
  host: {
    class: 'block min-w-0',
    'data-slot': 'indicadores',
    role: 'region',
    '[attr.aria-label]': "fachada.i18n.t('people.overview.title')",
  },
  template: `
    <fin-zona-de-carga
      tipo="kpi"
      [filas]="4"
      [cargando]="fachada.cargandoOActualizando()"
      [hayDatos]="fachada.posicionesListas()"
      [vacioEnContenido]="true"
    >
      <div
        class="grid gap-3 [&_.truncate]:whitespace-normal"
        [class]="columnas() === 4 ? 'grid-cols-4' : 'grid-cols-2'"
      >
        @if (fachada.can(P.personas.deudas.listar)) {
          <fin-indicador
            [etiqueta]="fachada.i18n.t('people.kpi.owed.label')"
            icono="trendUp"
            tono="exito"
            [valor]="fachada.store.money(fachada.peopleOwed())"
            [pista]="fachada.i18n.t('people.kpi.owed.hint')"
          />
        }
        @if (fachada.can(P.personas.obligaciones.listar)) {
          <fin-indicador
            [etiqueta]="fachada.i18n.t('people.kpi.owing.label')"
            icono="trendDown"
            tono="peligro"
            [valor]="fachada.store.money(fachada.peopleOwing())"
            [pista]="fachada.i18n.t('people.kpi.owing.hint')"
          />
        }
        <fin-indicador
          [etiqueta]="fachada.i18n.t('people.kpi.count.label')"
          icono="people"
          [valor]="fachada.store.data().people.length.toString()"
          [pista]="fachada.i18n.t('people.kpi.count.hint')"
        />
        <fin-indicador
          [etiqueta]="fachada.i18n.t('people.kpi.slowest.label')"
          icono="clock"
          tono="aviso"
          [valor]="fachada.slowestPayer().name"
          [pista]="fachada.i18n.t(fachada.slowestPayer().hintKey, { days: fachada.slowestPayer().days })"
        />
      </div>
    </fin-zona-de-carga>
  `,
})
export class IndicadoresDePersonasComponent {
  protected readonly fachada = inject(PeopleFachada);
  protected readonly P = P;
  readonly columnas = input<2 | 4>(2);
}
