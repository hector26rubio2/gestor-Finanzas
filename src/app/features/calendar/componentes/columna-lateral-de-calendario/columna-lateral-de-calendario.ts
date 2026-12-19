import { Component, inject, input } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { DiaElegidoComponent } from '../dia-elegido/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../obligaciones-de-calendario/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../recurrentes-de-calendario/recurrentes-de-calendario';

@Component({
  selector: 'app-columna-lateral-de-calendario',
  imports: [
    ZonaDeCargaComponent,
    DiaElegidoComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
  ],
  host: {
    class: 'relative flex min-h-0 min-w-0 flex-col gap-3.5 self-stretch overflow-y-auto',
    'data-slot': 'recurrentes-y-dia',
  },
  template: `
    <section
      data-slot="dia-seleccionado"
      class="min-w-0 flex-none rounded-card border border-border bg-card p-4 shadow-card"
    >
      <h2 class="mb-2 text-sm font-bold">{{ fachada.i18n.t('calendar.panel.label') }}</h2>
      <app-dia-elegido />
    </section>
    <section
      data-tour="calendario-agenda"
      data-slot="obligaciones"
      class="relative min-w-0 flex-none rounded-card border border-border bg-card p-4 shadow-card"
    >
      <fin-zona-de-carga
        tipo="lista"
        [filas]="5"
        [cargando]="fachada.cargandoAgenda()"
        [hayDatos]="fachada.hayAgenda()"
        [vacioEnContenido]="true"
      >
        @if (fachada.hayPendientes()) {
          <app-obligaciones-de-calendario
            tour="calendario-pendientes"
            [plegable]="agendaPlegable()"
            [titulo]="fachada.i18n.t('calendar.agenda.pending')"
            [entradas]="fachada.agendaPendiente()"
          />
        }
        <app-obligaciones-de-calendario
          tour="calendario-proximos"
          [plegable]="agendaPlegable()"
          testidMas="proximos-mas"
          [titulo]="fachada.i18n.t('calendar.agenda.title')"
          [entradas]="fachada.agendaProxima()"
          [textoVacio]="fachada.hayProximos() ? '' : fachada.i18n.t('calendar.agenda.empty')"
        />
      </fin-zona-de-carga>
    </section>
    <section class="min-w-0 flex-none rounded-card border border-border bg-card p-4 shadow-card">
      <app-recurrentes-de-calendario />
    </section>
  `,
})
export class ColumnaLateralDeCalendarioComponent {
  readonly agendaPlegable = input(false);
  protected readonly fachada = inject(CalendarFachada);
}
