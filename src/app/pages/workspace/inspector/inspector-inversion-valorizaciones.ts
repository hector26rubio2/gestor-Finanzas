import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import type { ApiValuation } from '@core/api';
import { IconComponent } from '@ui/icon';
import { FormatoDeInversionFachada } from './formato-de-inversion.fachada';
import { presentacionDeValorizacion } from './historial-de-inversion';

@Component({
  selector: 'app-inspector-inversion-valorizaciones',
  imports: [HlmButton, HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  templateUrl: './inspector-inversion-valorizaciones.html',
})
export class InspectorInversionValorizacionesComponent {
  protected readonly formato = inject(FormatoDeInversionFachada);
  readonly valorizaciones = input<readonly ApiValuation[] | null>(null);
  readonly puedeReversar = input(false);
  readonly anular = output<ApiValuation>();

  protected readonly presentacionDeFuente = presentacionDeValorizacion;
}
