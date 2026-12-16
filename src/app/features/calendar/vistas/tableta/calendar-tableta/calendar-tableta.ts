import { Component, computed, effect, inject, signal } from '@angular/core';
import { SkeletonComponent } from '@ui/skeleton';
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
    SkeletonComponent,
  ],
  host: {
    class: 'min-w-0',
    '[class]': "fachada.horizontal() ? 'flex min-h-0 flex-1 flex-col' : 'block'",
    'data-slot': 'calendario-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
  template: `
    <section
      class="grid min-w-0 items-start gap-5"
      [class]="
        fachada.horizontal()
          ? 'h-full min-h-0 grid-cols-[minmax(0,1fr)_20rem] grid-rows-[minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)] pb-4'
      "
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
      @if (agendaLista() || fachada.horizontal()) {
        <div
          data-slot="columna-lateral"
          class="grid min-w-0 content-start gap-3"
          [class]="fachada.horizontal() ? 'relative max-h-full self-start overflow-y-auto' : ''"
        >
          <aside
            data-tour="calendario-agenda"
            class="min-w-0 rounded-card bg-card p-4 shadow-card"
            data-slot="zona-agenda"
            [attr.aria-label]="fachada.i18n.t('calendar.agenda.title')"
          >
            <app-calendario-tableta-agenda />
          </aside>
          <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="zona-proximos">
            <app-calendario-tableta-proximos />
          </section>
        </div>
      } @else {
        <fin-skeleton tipo="lista" [filas]="4" />
      }
    </section>
  `,
})
export class CalendarTabletaComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly agendaLista = signal(!this.fachada.cargandoAgenda());
  constructor() {
    effect(() => {
      if (!this.fachada.cargandoAgenda()) this.agendaLista.set(true);
    });
  }

  protected readonly alturaDelMes = computed(() => {
    const vista = this.fachada.calendarView();
    if (this.fachada.horizontal()) return 'relative h-full min-h-0 overflow-y-auto';
    if (vista === 'month') return 'min-h-[34rem]';
    return vista === 'year' ? '' : 'h-[min(62dvh,560px)]';
  });
}
