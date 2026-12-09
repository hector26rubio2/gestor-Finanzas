import { Component, computed, inject, signal } from '@angular/core';
import { SegmentedComponent } from '@ui/segmented';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../calendar-fachada';
import { CabeceraDeCalendarioComponent } from '../partes/cabecera-de-calendario';
import { DiaElegidoComponent } from '../partes/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../partes/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../partes/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../partes/vista-de-calendario';

@Component({
  selector: 'app-calendar-tableta',
  imports: [
    SegmentedComponent,
    ZonaDeCargaComponent,
    CabeceraDeCalendarioComponent,
    DiaElegidoComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1', 'data-slot': 'calendario-tableta' },
  template: `
    <section class="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3.5" data-slot="calendario">
      <div class="flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card">
        <app-cabecera-de-calendario />
        <app-vista-de-calendario [compacto]="true" [columnasDelAnio]="3" />
      </div>
      <aside
        data-tour="calendario-agenda"
        class="grid min-w-0 content-start gap-3 self-start overflow-y-auto rounded-card border border-border bg-card p-4 shadow-card"
      >
        <fin-segmented
          [value]="panel()"
          (valueChange)="panel.set($event)"
          [options]="opciones()"
          [ariaLabel]="fachada.i18n.t('calendar.panel.tabs')"
          estilo="acento"
        />
        @if (panel() === 'recurrentes') {
          <app-recurrentes-de-calendario />
        } @else {
          <app-dia-elegido [limite]="4" />
          <fin-zona-de-carga
            tipo="lista"
            [filas]="4"
            [cargando]="fachada.cargandoAgenda()"
            [hayDatos]="fachada.hayAgenda()"
            [vacioEnContenido]="true"
          >
            @if (fachada.hayPendientes()) {
              <app-obligaciones-de-calendario
                tour="calendario-pendientes"
                [titulo]="fachada.i18n.t('calendar.agenda.pending')"
                [entradas]="fachada.agendaPendiente()"
                [limite]="4"
              />
            }
            <app-obligaciones-de-calendario
              tour="calendario-proximos"
              testidMas="proximos-mas"
              [titulo]="fachada.i18n.t('calendar.agenda.title')"
              [entradas]="fachada.agendaProxima()"
              [limite]="5"
              [textoVacio]="fachada.hayProximos() ? '' : fachada.i18n.t('calendar.agenda.empty')"
            />
          </fin-zona-de-carga>
        }
      </aside>
    </section>
  `,
})
export class CalendarTabletaComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly panel = signal('agenda');
  protected readonly opciones = computed(() => [
    { value: 'agenda', label: this.fachada.i18n.t('calendar.panel.agenda') },
    { value: 'recurrentes', label: this.fachada.i18n.t('calendar.recurring.title') },
  ]);
}
