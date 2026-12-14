import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChipFiltroComponent } from '@ui/chips';
import { DateFieldComponent } from '@ui/date-field';
import { EncabezadoSeccionComponent } from '@ui/encabezado-seccion';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SegmentedComponent } from '@ui/segmented';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../../calendar.fachada';
import { DiaElegidoComponent } from '../../../componentes/dia-elegido/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../../../componentes/obligaciones-de-calendario/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-movil',
  imports: [
    FormsModule,
    HlmButton,
    ChipFiltroComponent,
    DateFieldComponent,
    EncabezadoSeccionComponent,
    HojaComponent,
    IconComponent,
    SegmentedComponent,
    ZonaDeCargaComponent,
    DiaElegidoComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  templateUrl: './calendar-movil.html',
  host: { class: 'block min-w-0', 'data-slot': 'calendario-movil' },
})
export class CalendarMovilComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly opcionesDeVista = computed(() =>
    this.fachada.calendarViews().map((vista) => ({ value: vista.value, label: vista.label })),
  );

  protected elegirVista(valor: string): void {
    this.fachada.setCalendarView(valor as 'day' | 'week' | 'month' | 'year');
  }
}
