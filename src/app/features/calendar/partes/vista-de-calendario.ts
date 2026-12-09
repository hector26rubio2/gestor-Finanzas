import { Component, inject, input } from '@angular/core';
import { CalendarFachada } from '../calendar-fachada';
import { CalendarioAnioComponent } from './calendario-anio';
import { CalendarioHorasComponent } from './calendario-horas';
import { CalendarioMesCompactoComponent } from './calendario-mes-compacto';
import { CalendarioMesGrandeComponent } from './calendario-mes-grande';

@Component({
  selector: 'app-vista-de-calendario',
  imports: [
    CalendarioAnioComponent,
    CalendarioHorasComponent,
    CalendarioMesCompactoComponent,
    CalendarioMesGrandeComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col' },
  template: `
    @switch (fachada.calendarView()) {
      @case ('year') {
        <app-calendario-anio [columnas]="columnasDelAnio()" />
      }
      @case ('month') {
        @if (compacto()) {
          <app-calendario-mes-compacto />
        } @else {
          <app-calendario-mes-grande />
        }
      }
      @default {
        <app-calendario-horas />
      }
    }
  `,
})
export class VistaDeCalendarioComponent {
  protected readonly fachada = inject(CalendarFachada);
  readonly compacto = input(false);
  readonly columnasDelAnio = input(4);
}
