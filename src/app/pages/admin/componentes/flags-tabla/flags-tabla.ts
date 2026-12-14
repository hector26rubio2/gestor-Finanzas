import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { FlagsFachada } from '@pages/admin/componentes/flags/flags.fachada';

@Component({
  selector: 'app-admin-flags-tabla',
  imports: [HlmBadge, HlmSwitch, HlmTableImports, IconComponent, ZonaDeCargaComponent],
  host: { class: 'contents' },
  templateUrl: './flags-tabla.html',
})
export class FlagsTablaComponent {
  readonly f = inject(FlagsFachada);
}
