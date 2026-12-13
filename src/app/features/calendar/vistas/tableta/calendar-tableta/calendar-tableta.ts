import { Component, computed, inject } from '@angular/core';
import { CalendarFachada } from '../../../calendar.fachada';
import { CalendarioAnioComponent } from '../../../componentes/calendario-anio/calendario-anio';
import { CalendarioHorasComponent } from '../../../componentes/calendario-horas/calendario-horas';
import { CalendarioTabletaAgendaComponent } from '../calendario-tableta-agenda/calendario-tableta-agenda';
import { CalendarioTabletaBarraComponent } from '../calendario-tableta-barra/calendario-tableta-barra';
import { CalendarioTabletaMesComponent } from '../calendario-tableta-mes/calendario-tableta-mes';
import { CalendarioTabletaProximosComponent } from '../calendario-tableta-proximos/calendario-tableta-proximos';

@Component({
  selector: 'app-calendar-tableta',
  imports: [
    CalendarioAnioComponent,
    CalendarioHorasComponent,
    CalendarioTabletaAgendaComponent,
    CalendarioTabletaBarraComponent,
    CalendarioTabletaMesComponent,
    CalendarioTabletaProximosComponent,
  ],
  host: {
    class: 'block min-w-0',
    'data-slot': 'calendario-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
  template: `
    <section
      class="grid min-w-0 items-start gap-5 pb-4"
      [class]="fachada.horizontal() ? 'grid-cols-[minmax(0,1fr)_20rem]' : 'grid-cols-[minmax(0,1fr)]'"
      data-slot="calendario"
    >
      <div
        class="flex min-w-0 flex-col gap-3 rounded-card bg-card p-4 shadow-card"
        [class]="alturaDelMes()"
        data-slot="zona-del-mes"
      >
        <app-calendario-tableta-barra />
        @switch (fachada.calendarView()) {
          @case ('month') {
            <app-calendario-tableta-mes />
          }
          @case ('year') {
            <app-calendario-anio [columnas]="fachada.horizontal() ? 4 : 3" />
          }
          @default {
            <app-calendario-horas />
          }
        }
      </div>
      <div
        data-slot="columna-lateral"
        class="grid min-w-0 content-start gap-5"
        [class]="fachada.horizontal() ? 'sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto' : ''"
      >
        <aside
          data-tour="calendario-agenda"
          class="min-w-0 rounded-card bg-card p-5 shadow-card"
          data-slot="zona-agenda"
          [attr.aria-label]="fachada.i18n.t('calendar.agenda.title')"
        >
          <app-calendario-tableta-agenda />
        </aside>
        <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="zona-proximos">
          <app-calendario-tableta-proximos />
        </section>
      </div>
    </section>
  `,
})
export class CalendarTabletaComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly alturaDelMes = computed(() => {
    const vista = this.fachada.calendarView();
    if (vista === 'month') return this.fachada.horizontal() ? 'min-h-[min(46rem,calc(100dvh-8rem))]' : 'min-h-[34rem]';
    return vista === 'year' ? '' : 'h-[min(62dvh,560px)]';
  });
}
