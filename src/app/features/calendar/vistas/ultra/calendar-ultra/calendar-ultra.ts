import { Component, inject } from '@angular/core';
import { PanelDerechoComponent, PanelSeccionComponent } from '@ui/panel-derecho';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../../calendar.fachada';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { DiaElegidoComponent } from '../../../componentes/dia-elegido/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../../../componentes/obligaciones-de-calendario/obligaciones-de-calendario';
import { RecurrentesDeCalendarioComponent } from '../../../componentes/recurrentes-de-calendario/recurrentes-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-ultra',
  imports: [
    ZonaDeCargaComponent,
    PanelDerechoComponent,
    PanelSeccionComponent,
    CabeceraDeCalendarioComponent,
    DiaElegidoComponent,
    ObligacionesDeCalendarioComponent,
    RecurrentesDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'calendario-ultra' },
  template: `
    <section
      class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(0,1fr)_minmax(20rem,24%)_minmax(18rem,20%)] gap-3.5 self-stretch"
      data-slot="calendario"
    >
      <div class="flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card">
        <app-cabecera-de-calendario />
        <div class="relative min-h-0 flex-1 overflow-y-auto" data-slot="cuerpo-del-calendario">
          <app-vista-de-calendario [columnasDelAnio]="4" />
        </div>
      </div>
      <aside
        data-tour="calendario-agenda"
        data-slot="obligaciones"
        class="relative min-h-0 min-w-0 self-stretch overflow-y-auto rounded-card border border-border bg-card p-4 shadow-card"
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
      <aside
        data-slot="recurrentes-y-dia"
        class="relative min-h-0 min-w-0 self-stretch overflow-y-auto rounded-card border border-border bg-card p-4 shadow-card"
      >
        <app-recurrentes-de-calendario />
      </aside>
    </section>
    <fin-panel-derecho [etiqueta]="fachada.i18n.t('calendar.panel.label')">
      <fin-panel-seccion [titulo]="fachada.i18n.t('calendar.panel.label')" icono="calendar">
        <app-dia-elegido />
      </fin-panel-seccion>
    </fin-panel-derecho>
  `,
})
export class CalendarUltraComponent {
  protected readonly fachada = inject(CalendarFachada);
}
