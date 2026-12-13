import { Component, computed, inject, signal } from '@angular/core';
import { Pantalla } from '@ui/pantalla';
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
  host: { class: 'block min-w-0', 'data-slot': 'calendario-tableta' },
  template: `
    <section
      class="grid min-w-0 items-start gap-4 pb-4"
      [class]="horizontal() ? '[grid-template-columns:minmax(0,3fr)_minmax(0,2fr)]' : 'grid-cols-1'"
      data-slot="calendario"
    >
      <div
        class="flex min-w-0 flex-col overflow-hidden rounded-card bg-card pb-2 shadow-card"
        [class]="franjaHoraria() ? 'h-[min(62dvh,560px)]' : ''"
      >
        <app-cabecera-de-calendario [compacta]="true" />
        <app-vista-de-calendario [compacto]="true" [columnasDelAnio]="3" />
      </div>
      <aside
        data-tour="calendario-agenda"
        class="grid min-w-0 content-start gap-3 rounded-card bg-card p-4 shadow-card"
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
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');
  protected readonly franjaHoraria = computed(
    () => this.fachada.calendarView() === 'day' || this.fachada.calendarView() === 'week',
  );
  protected readonly panel = signal('agenda');
  protected readonly opciones = computed(() => [
    { value: 'agenda', label: this.fachada.i18n.t('calendar.panel.agenda') },
    { value: 'recurrentes', label: this.fachada.i18n.t('calendar.recurring.title') },
  ]);
}
