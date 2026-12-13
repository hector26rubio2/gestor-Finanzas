import { Component, computed, inject } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
import { CalendarFachada } from '../calendar-fachada';
import { CalendarioAnioComponent } from '../partes/calendario-anio';
import { CalendarioHorasComponent } from '../partes/calendario-horas';
import { CalendarioTabletaAgendaComponent } from './tableta/calendario-tableta-agenda';
import { CalendarioTabletaBarraComponent } from './tableta/calendario-tableta-barra';
import { CalendarioTabletaMesComponent } from './tableta/calendario-tableta-mes';
import { CalendarioTabletaProximosComponent } from './tableta/calendario-tableta-proximos';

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
  host: { class: 'block min-w-0', 'data-slot': 'calendario-tableta', '[attr.data-orientacion]': 'orientacion()' },
  template: `
    <section
      class="grid min-w-0 items-start gap-5 pb-4"
      [class]="horizontal() ? 'grid-cols-[minmax(0,1fr)_20rem]' : 'grid-cols-[minmax(0,1fr)]'"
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
            <app-calendario-anio [columnas]="horizontal() ? 4 : 3" />
          }
          @default {
            <app-calendario-horas />
          }
        }
      </div>
      <div
        data-slot="columna-lateral"
        class="grid min-w-0 content-start gap-5"
        [class]="horizontal() ? 'sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto' : ''"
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
  private readonly pantalla = inject(Pantalla);
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly alturaDelMes = computed(() => {
    const vista = this.fachada.calendarView();
    if (vista === 'month') return this.horizontal() ? 'min-h-[min(46rem,calc(100dvh-8rem))]' : 'min-h-[34rem]';
    return vista === 'year' ? '' : 'h-[min(62dvh,560px)]';
  });
}
