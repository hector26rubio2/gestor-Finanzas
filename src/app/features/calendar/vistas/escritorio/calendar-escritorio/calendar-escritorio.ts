import { Component, inject } from '@angular/core';
import { AccionesDePaginaDirective } from '@shared/acciones-de-pagina';
import { CalendarFachada } from '../../../calendar.fachada';
import { ColumnaLateralDeCalendarioComponent } from '../../../componentes/columna-lateral-de-calendario/columna-lateral-de-calendario';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-escritorio',
  imports: [
    AccionesDePaginaDirective,
    CabeceraDeCalendarioComponent,
    ColumnaLateralDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1', 'data-slot': 'calendario-escritorio' },
  template: `
    <ng-template finAccionesDePagina>
      <app-cabecera-de-calendario [enCabecera]="true" />
    </ng-template>
    <section
      class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(0,1fr)_clamp(20rem,24vw,30rem)] gap-3.5"
      data-slot="calendario"
    >
      <div class="flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card">
        <div
          class="relative min-h-0 flex-1 overflow-y-auto"
          [class.flex]="fachada.calendarView() === 'year'"
          data-slot="cuerpo-del-calendario"
        >
          <app-vista-de-calendario [columnasDelAnio]="4" />
        </div>
      </div>
      <app-columna-lateral-de-calendario [agendaPlegable]="true" />
    </section>
  `,
})
export class CalendarEscritorioComponent {
  protected readonly fachada = inject(CalendarFachada);
}
