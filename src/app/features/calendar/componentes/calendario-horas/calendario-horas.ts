import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { claseDeFlujo } from '@core/state';
import { CalendarFachada } from '../../calendar.fachada';

@Component({
  selector: 'app-calendario-horas',
  imports: [HlmTooltip, HlmButton, ZonaDeCargaComponent],
  templateUrl: './calendario-horas.html',
  host: { class: 'flex min-h-0 min-w-0 flex-1 flex-col', 'data-slot': 'calendario-horas' },
})
export class CalendarioHorasComponent {
  protected readonly fachada = inject(CalendarFachada);
  protected readonly claseDeFlujo = claseDeFlujo;
}
