import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { MovimientosCompactosComponent } from '@shared/movements';
import type { Account } from '@core/state';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-recientes',
  imports: [HlmButton, MovimientosCompactosComponent],
  host: { class: 'contents' },
  templateUrl: './inspector-recientes.html',
})
export class InspectorRecientesComponent {
  readonly f = inject(InspectorFachada);
  readonly a = input.required<Account>();
}
