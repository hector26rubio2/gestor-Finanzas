import { Component, inject, input } from '@angular/core';
import { CalendarFachada } from '../../calendar.fachada';
import { CalendarioAnioComponent } from '../calendario-anio/calendario-anio';
import { CalendarioHorasComponent } from '../calendario-horas/calendario-horas';
import { CalendarioMesCompactoComponent } from '../calendario-mes-compacto/calendario-mes-compacto';
import { CalendarioMesGrandeComponent } from '../calendario-mes-grande/calendario-mes-grande';
import { CalendarioMesMovilComponent } from '../calendario-mes-movil/calendario-mes-movil';

@Component({
  selector: 'app-vista-de-calendario',
  imports: [
    CalendarioAnioComponent,
    CalendarioHorasComponent,
    CalendarioMesCompactoComponent,
    CalendarioMesGrandeComponent,
    CalendarioMesMovilComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col' },
  template: `
    @switch (fachada.calendarView()) {
      @case ('year') {
        <app-calendario-anio [columnas]="columnasDelAnio()" />
      }
      @case ('month') {
        @if (movil()) {
          <app-calendario-mes-movil />
        } @else if (compacto()) {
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
  readonly movil = input(false);
  readonly columnasDelAnio = input(4);
}
