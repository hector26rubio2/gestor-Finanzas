import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { DateFieldComponent } from '@ui/date-field';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon/icon';
import { SegmentedComponent } from '@ui/segmented';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../calendar-fachada';
import { DiaElegidoComponent } from '../partes/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../partes/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../partes/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../partes/vista-de-calendario';

@Component({
  selector: 'app-calendar-movil',
  imports: [
    FormsModule,
    HlmButton,
    DateFieldComponent,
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
  protected readonly hojaDeVista = signal(false);
  protected readonly hojaDeRecurrentes = signal(false);
  protected readonly opcionesDeVista = computed(() =>
    this.fachada.calendarViews().map((vista) => ({ value: vista.value, label: vista.label })),
  );
  protected elegirVista(valor: string): void {
    this.fachada.setCalendarView(valor as 'day' | 'week' | 'month' | 'year');
  }
  protected irAHoy(): void {
    this.fachada.goCalendarToday();
    this.hojaDeVista.set(false);
  }
}
