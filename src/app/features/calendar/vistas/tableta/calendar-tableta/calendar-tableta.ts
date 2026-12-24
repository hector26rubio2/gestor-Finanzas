import { Component, inject } from '@angular/core';
import { CalendarFachada } from '../../../calendar.fachada';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { CifrasDelPeriodoComponent } from '../../../componentes/cifras-del-periodo/cifras-del-periodo';
import { ColumnaLateralDeCalendarioComponent } from '../../../componentes/columna-lateral-de-calendario/columna-lateral-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-tableta',
  imports: [
    CabeceraDeCalendarioComponent,
    CifrasDelPeriodoComponent,
    ColumnaLateralDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: {
    '[class]': "'flex min-w-0 flex-col gap-3.5 ' + (fachada.horizontal() ? 'min-h-0 flex-1' : 'pb-4')",
    'data-slot': 'calendario-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
  template: `
    @if (fachada.viendoRecurrentes()) {
      <app-recurrentes-de-calendario />
    } @else {
      <app-cabecera-de-calendario />
      @if (fachada.calendarView() === 'year') {
        <app-vista-de-calendario data-slot="calendario" [columnasDelAnio]="fachada.horizontal() ? 4 : 3" />
      } @else {
        <section
          class="grid min-w-0 gap-3.5"
          [class]="
            fachada.horizontal()
              ? 'min-h-0 flex-1 grid-cols-[minmax(0,1fr)_18rem] grid-rows-[minmax(0,1fr)]'
              : 'grid-cols-[minmax(0,1fr)]'
          "
          data-slot="calendario"
        >
          <div
            class="relative flex min-w-0 flex-col rounded-card bg-card shadow-card"
            [class]="alturaDelCuerpo()"
            data-slot="cuerpo-del-calendario"
          >
            <app-vista-de-calendario />
          </div>
          @if (!fachada.horizontal()) {
            <app-cifras-del-periodo />
          }
          <app-columna-lateral-de-calendario [enCuadricula]="!fachada.horizontal()" />
        </section>
      }
    }
  `,
})
export class CalendarTabletaComponent {
  protected readonly fachada = inject(CalendarFachada);

  protected alturaDelCuerpo(): string {
    if (this.fachada.horizontal()) return 'min-h-0 overflow-y-auto';
    return this.fachada.calendarView() === 'day' ? 'h-[min(62dvh,560px)]' : '';
  }
}
