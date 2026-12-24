import { Component, inject } from '@angular/core';
import { CompromisosListaComponent } from '@shared/compromisos';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-proximos-siete-dias',
  imports: [CompromisosListaComponent],
  host: { class: 'block min-w-0 rounded-card bg-card p-4 shadow-card', 'data-slot': 'proximos-siete-dias' },
  template: `
    <h2 class="mb-2 text-base font-bold">{{ fachada.i18n.t('calendar.tablet.next7.title') }}</h2>
    @if (fachada.proximosSieteDias().length) {
      <fin-compromisos-lista
        [items]="fachada.proximosSieteDias()"
        [etiqueta]="fachada.i18n.t('calendar.tablet.next7.title')"
        (abrir)="fachada.inspeccionarCompromiso($event.compromiso)"
      />
    } @else {
      <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('calendar.agenda.empty') }}</p>
    }
  `,
})
export class ProximosSieteDiasComponent {
  protected readonly fachada = inject(CalendarFachada);
}
