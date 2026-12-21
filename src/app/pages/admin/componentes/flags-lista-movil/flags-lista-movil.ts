import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject } from '@angular/core';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { IconComponent } from '@ui/icon';
import { FlagsFachada } from '@pages/admin/componentes/flags/flags.fachada';

@Component({
  selector: 'app-admin-flags-lista-movil',
  imports: [HlmTooltip, HlmSwitch, IconComponent],
  host: { class: 'contents' },
  templateUrl: './flags-lista-movil.html',
})
export class FlagsListaMovilComponent {
  readonly f = inject(FlagsFachada);
}
