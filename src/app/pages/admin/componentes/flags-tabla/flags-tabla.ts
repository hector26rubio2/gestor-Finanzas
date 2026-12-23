import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { IconComponent } from '@ui/icon';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { FlagsFachada } from '@pages/admin/componentes/flags/flags.fachada';

import { HeredarBanderaComponent } from '@pages/admin/componentes/flags/heredar-bandera';

@Component({
  selector: 'app-admin-flags-tabla',
  imports: [
    HeredarBanderaComponent,
    HlmButton,
    HlmBadge,
    HlmSwitch,
    HlmTableImports,
    IconComponent,
    ZonaDeCargaComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './flags-tabla.html',
})
export class FlagsTablaComponent {
  readonly f = inject(FlagsFachada);
  private readonly tabla = viewChild<ElementRef<HTMLElement>>('tablaScroll');

  constructor() {
    effect(() => {
      this.f.pagina();
      this.f.search();
      this.f.alcanceFiltro();
      this.f.tamano();
      const region = this.tabla()?.nativeElement;
      if (region) region.scrollTop = 0;
    });
  }
}
