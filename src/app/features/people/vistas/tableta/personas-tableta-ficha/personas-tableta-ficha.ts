import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input, output } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { DetalleDeudaPagosComponent } from '../../../componentes/historial-de-persona/detalle-deuda-pagos';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-personas-tableta-ficha',
  imports: [
    HlmTooltip,
    AvatarInicialesComponent,
    BarraDeAvanceComponent,
    ChipEstadoComponent,
    HlmButton,
    IconComponent,
    DetalleDeudaPagosComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-5', 'data-slot': 'ficha-de-persona' },
  templateUrl: './personas-tableta-ficha.html',
})
export class PersonasTabletaFichaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly conCierre = input(false);
  readonly cerrar = output<void>();
}
