import { Component, inject, input } from '@angular/core';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { CalendarFachada } from '../../calendar.fachada';
import { DiaElegidoComponent } from '../dia-elegido/dia-elegido';
import { ObligacionesDeCalendarioComponent } from '../obligaciones-de-calendario/obligaciones-de-calendario';
import { ProximosSieteDiasComponent } from '../proximos-siete-dias/proximos-siete-dias';

@Component({
  selector: 'app-columna-lateral-de-calendario',
  imports: [DiaElegidoComponent, ObligacionesDeCalendarioComponent, ProximosSieteDiasComponent, ZonaDeCargaComponent],
  host: {
    '[class]':
      "enCuadricula() ? 'grid min-w-0 grid-cols-2 items-start gap-3.5' : 'relative flex min-h-0 min-w-0 flex-col gap-3.5 self-stretch overflow-y-auto'",
    'data-slot': 'columna-lateral',
  },
  template: `
    <section data-slot="dia-seleccionado" class="min-w-0 flex-none rounded-card bg-card p-4 shadow-card">
      <app-dia-elegido [limite]="6" />
    </section>
    <app-proximos-siete-dias class="flex-none" />
    <section
      data-tour="calendario-agenda"
      data-slot="obligaciones"
      class="relative min-w-0 flex-none rounded-card bg-card p-4 shadow-card"
      [class.col-span-2]="enCuadricula()"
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
            [plegable]="true"
            [titulo]="fachada.i18n.t('calendar.agenda.pending')"
            [entradas]="fachada.agendaPendiente()"
          />
        }
        <app-obligaciones-de-calendario
          tour="calendario-proximos"
          [plegable]="true"
          testidMas="proximos-mas"
          [titulo]="fachada.i18n.t('calendar.agenda.title')"
          [entradas]="fachada.agendaProxima()"
          [textoVacio]="fachada.hayProximos() ? '' : fachada.i18n.t('calendar.agenda.empty')"
        />
      </fin-zona-de-carga>
    </section>
  `,
})
export class ColumnaLateralDeCalendarioComponent {
  readonly enCuadricula = input(false);
  protected readonly fachada = inject(CalendarFachada);
}
