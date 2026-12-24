import { Component, inject } from '@angular/core';
import { CalendarFachada } from '../../../calendar.fachada';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { CifrasDelPeriodoComponent } from '../../../componentes/cifras-del-periodo/cifras-del-periodo';
import { ColumnaLateralDeCalendarioComponent } from '../../../componentes/columna-lateral-de-calendario/columna-lateral-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-escritorio',
  imports: [
    CabeceraDeCalendarioComponent,
    CifrasDelPeriodoComponent,
    ColumnaLateralDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-3.5', 'data-slot': 'calendario-escritorio' },
  template: `
    @if (fachada.viendoRecurrentes()) {
      <app-recurrentes-de-calendario />
    } @else {
      <app-cabecera-de-calendario />
      @if (fachada.calendarView() === 'year') {
        <app-vista-de-calendario data-slot="calendario" [columnasDelAnio]="4" />
      } @else {
        <section
          class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_21rem] grid-rows-[minmax(0,1fr)] gap-3.5"
          data-slot="calendario"
        >
          <div class="flex min-h-0 min-w-0 flex-col gap-3.5">
            <div
              class="relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-card bg-card shadow-card"
              data-slot="cuerpo-del-calendario"
            >
              <app-vista-de-calendario />
            </div>
            <app-cifras-del-periodo />
          </div>
          <app-columna-lateral-de-calendario />
        </section>
      }
    }
  `,
})
export class CalendarEscritorioComponent {
  protected readonly fachada = inject(CalendarFachada);
}
