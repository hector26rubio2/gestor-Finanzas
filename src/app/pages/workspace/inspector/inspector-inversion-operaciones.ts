import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import type { ApiInvestmentOperation } from '@core/api';
import { IconComponent } from '@ui/icon';
import { FormatoDeInversionFachada } from './formato-de-inversion.fachada';
import { presentacionDeOperacion } from './historial-de-inversion';

@Component({
  selector: 'app-inspector-inversion-operaciones',
  imports: [HlmButton, HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  templateUrl: './inspector-inversion-operaciones.html',
})
export class InspectorInversionOperacionesComponent {
  protected readonly formato = inject(FormatoDeInversionFachada);
  readonly operaciones = input<readonly ApiInvestmentOperation[] | null>(null);
  readonly fallo = input(false);
  readonly puedeReversar = input(false);
  readonly reversar = output<ApiInvestmentOperation>();

  protected readonly presentacion = presentacionDeOperacion;
}
