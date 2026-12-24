import { Component, computed, inject } from '@angular/core';
import { CalendarFachada } from '../../../calendar.fachada';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { CifrasDelPeriodoComponent } from '../../../componentes/cifras-del-periodo/cifras-del-periodo';
import { ColumnaLateralDeCalendarioComponent } from '../../../componentes/columna-lateral-de-calendario/columna-lateral-de-calendario';
import { ContextoDeCalendarioComponent } from '../../../componentes/contexto-de-calendario/contexto-de-calendario';
import { PendientesDePlanDelCalendarioComponent } from '../../../componentes/pendientes-de-plan-del-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-ultra',
  imports: [
    CabeceraDeCalendarioComponent,
    CifrasDelPeriodoComponent,
    ColumnaLateralDeCalendarioComponent,
    ContextoDeCalendarioComponent,
    PendientesDePlanDelCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col gap-4', 'data-slot': 'calendario-ultra' },
  template: `
    @if (fachada.viendoRecurrentes()) {
      <app-recurrentes-de-calendario />
    } @else {
      <app-cabecera-de-calendario />
      @if (fachada.calendarView() === 'year') {
        <app-vista-de-calendario data-slot="calendario" [columnasDelAnio]="6" />
      } @else {
        <section
          class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)_minmax(20rem,24rem)] grid-rows-[minmax(0,1fr)] gap-4"
          data-slot="calendario"
        >
          <div class="flex min-h-0 min-w-0 flex-col gap-4">
            <div
              class="relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded-card bg-card shadow-card"
              data-slot="cuerpo-del-calendario"
            >
              <fin-pendientes-de-plan-del-calendario [mes]="mesVisible()" />
              <app-vista-de-calendario [conDescripciones]="true" />
            </div>
            <app-cifras-del-periodo />
          </div>
          <app-columna-lateral-de-calendario />
          <app-contexto-de-calendario />
        </section>
      }
    }
  `,
})
export class CalendarUltraComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly mesVisible = computed(
    () => `${this.fachada.calendarYear()}-${String(this.fachada.calendarMonth() + 1).padStart(2, '0')}`,
  );
}
