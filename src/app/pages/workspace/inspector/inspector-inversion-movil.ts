import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ApiInvestmentOperation, ApiValuation } from '@core/api';
import type { Investment } from '@core/state';
import type { DatoDeFicha } from './historial-de-inversion';
import { InspectorInversionCabeceraComponent } from './inspector-inversion-cabecera';
import { InspectorInversionOperacionesComponent } from './inspector-inversion-operaciones';
import { InspectorInversionValorizacionesComponent } from './inspector-inversion-valorizaciones';

@Component({
  selector: 'fin-inspector-inversion-movil',
  imports: [
    InspectorInversionCabeceraComponent,
    InspectorInversionOperacionesComponent,
    InspectorInversionValorizacionesComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid min-w-0 gap-5', 'data-slot': 'ficha-de-inversion-movil' },
  templateUrl: './inspector-inversion-movil.html',
})
export class InspectorInversionMovilComponent {
  readonly inversion = input.required<Investment>();
  readonly datos = input<readonly DatoDeFicha[]>([]);
  readonly operaciones = input<readonly ApiInvestmentOperation[] | null>(null);
  readonly valorizaciones = input<readonly ApiValuation[] | null>(null);
  readonly fallo = input(false);
  readonly puedeEditar = input(false);
  readonly puedeReversar = input(false);
  readonly editar = output<void>();
  readonly archivar = output<void>();
  readonly reversarOperacion = output<ApiInvestmentOperation>();
  readonly anularValorizacion = output<ApiValuation>();
}
