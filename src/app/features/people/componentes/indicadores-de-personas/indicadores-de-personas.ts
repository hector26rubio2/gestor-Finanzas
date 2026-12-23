import { Component, inject, input } from '@angular/core';
import { IndicadorComponent } from '@ui/indicador';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { PeopleFachada } from '../../people.fachada';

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
      [class]="
        compacto() && columnas() === 4
          ? 'min-h-[100px] [&_fin-skeleton]:min-h-[100px] [&_fin-skeleton]:p-2! [&_fin-skeleton>div]:grid-cols-4!'
          : ''
      "
      [filas]="4"
      [cargando]="fachada.cargandoOActualizando()"
      [hayDatos]="fachada.posicionesListas()"
      [vacioEnContenido]="true"
    >
      <div
        class="grid gap-3 [&_.truncate]:whitespace-normal"
        [class]="columnas() === 4 ? 'grid-cols-4' : 'grid-cols-2'"
      >
        @if (fachada.puedeVerDeudas()) {
          <fin-indicador
            [compacto]="compacto()"
            [etiqueta]="fachada.i18n.t('people.kpi.owed.label')"
            icono="trendUp"
            tono="exito"
            [valor]="fachada.dinero(fachada.peopleOwed())"
            [pista]="fachada.i18n.t('people.kpi.owed.hint')"
          />
        }
        @if (fachada.puedeVerObligaciones()) {
          <fin-indicador
            [compacto]="compacto()"
            [etiqueta]="fachada.i18n.t('people.kpi.owing.label')"
            icono="trendDown"
            tono="peligro"
            [valor]="fachada.dinero(fachada.peopleOwing())"
            [pista]="fachada.i18n.t('people.kpi.owing.hint')"
          />
        }
        <fin-indicador
          [compacto]="compacto()"
          [etiqueta]="fachada.i18n.t('people.kpi.count.label')"
          icono="people"
          [valor]="fachada.cantidadDePersonas().toString()"
          [pista]="fachada.i18n.t('people.kpi.count.hint')"
        />
        <fin-indicador
          data-kpi-pago-lento
          [compacto]="compacto()"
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
  readonly columnas = input<2 | 4>(2);
  readonly compacto = input(false);
}
