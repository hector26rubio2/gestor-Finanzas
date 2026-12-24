import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../../people.fachada';
import { DetalleDeudaPagosComponent } from '../historial-de-persona/detalle-deuda-pagos';

@Component({
  selector: 'fin-persona-ficha',
  imports: [
    AvatarInicialesComponent,
    BarraDeAvanceComponent,
    ChipEstadoComponent,
    HlmButton,
    IconComponent,
    DetalleDeudaPagosComponent,
  ],
  host: { class: 'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4', 'data-slot': 'ficha-de-persona' },
  templateUrl: './ficha-de-persona.html',
})
export class PersonaFichaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
