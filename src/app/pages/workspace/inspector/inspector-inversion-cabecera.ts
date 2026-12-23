import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger } from '@spartan-ng/helm/dropdown-menu';
import type { Investment } from '@core/state';
import { presentacionDeInstrumento } from '@shared/utils';
import { IconComponent } from '@ui/icon';
import { FormatoDeInversionFachada } from './formato-de-inversion.fachada';

@Component({
  selector: 'app-inspector-inversion-cabecera',
  imports: [HlmButton, HlmDropdownMenu, HlmDropdownMenuItem, HlmDropdownMenuTrigger, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  templateUrl: './inspector-inversion-cabecera.html',
})
export class InspectorInversionCabeceraComponent {
  protected readonly formato = inject(FormatoDeInversionFachada);
  readonly inversion = input.required<Investment>();
  readonly puedeEditar = input(false);
  readonly editar = output<void>();
  readonly archivar = output<void>();

  protected readonly instrumento = computed(() => presentacionDeInstrumento(this.inversion().type));
  protected readonly valor = computed(() => this.formato.moneda(this.inversion().value, this.inversion().currency));
}
