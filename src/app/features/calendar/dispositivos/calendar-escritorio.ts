import { Component, inject } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../calendar-fachada';
import { CabeceraDeCalendarioComponent } from '../partes/cabecera-de-calendario';
import { ObligacionesDeCalendarioComponent } from '../partes/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../partes/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../partes/vista-de-calendario';

@Component({
  selector: 'app-calendar-escritorio',
  imports: [
    ZonaDeCargaComponent,
    CabeceraDeCalendarioComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1', 'data-slot': 'calendario-escritorio' },
  template: `
    <section class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_22rem] gap-3.5" data-slot="calendario">
      <div class="flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card">
        <app-cabecera-de-calendario />
        <app-vista-de-calendario [columnasDelAnio]="4" />
      </div>
      <aside
        data-tour="calendario-agenda"
        class="max-h-[calc(100dvh-9rem)] min-w-0 self-start overflow-y-auto rounded-card border border-border bg-card p-4 shadow-card"
      >
        <fin-zona-de-carga
          tipo="lista"
          [filas]="5"
          [cargando]="fachada.cargandoAgenda()"
          [hayDatos]="fachada.hayAgenda()"
          [vacioEnContenido]="true"
        >
          <app-recurrentes-de-calendario />
          @if (fachada.hayPendientes()) {
            <app-obligaciones-de-calendario
              tour="calendario-pendientes"
              [titulo]="fachada.i18n.t('calendar.agenda.pending')"
              [entradas]="fachada.agendaPendiente()"
            />
          }
          <app-obligaciones-de-calendario
            tour="calendario-proximos"
            testidMas="proximos-mas"
            [titulo]="fachada.i18n.t('calendar.agenda.title')"
            [entradas]="fachada.agendaProxima()"
            [textoVacio]="fachada.hayProximos() ? '' : fachada.i18n.t('calendar.agenda.empty')"
          />
        </fin-zona-de-carga>
      </aside>
    </section>
  `,
})
export class CalendarEscritorioComponent {
  protected readonly fachada = inject(CalendarFachada);
}
