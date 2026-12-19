import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PeopleFachada } from '../../people.fachada';
import { DetalleDeudaPagosComponent } from '../historial-de-persona/detalle-deuda-pagos';
import { PersonaHistorialComponent } from '../historial-de-persona/historial-de-persona';

@Component({
  selector: 'fin-persona-ficha',
  imports: [
    AvatarInicialesComponent,
    BarraDeAvanceComponent,
    ChipEstadoComponent,
    HlmButton,
    IconComponent,
    PersonaHistorialComponent,
    DetalleDeudaPagosComponent,
  ],
  host: {
    '[class]': 'claseDelHost()',
    'data-slot': 'ficha-de-persona',
  },
  templateUrl: './ficha-de-persona.html',
})
export class PersonaFichaComponent {
  protected readonly fachada = inject(PeopleFachada);
  readonly variante = input<'base' | 'movil'>('base');
  readonly conHistorial = input(true);
  protected readonly movil = computed(() => this.variante() === 'movil');
  protected readonly claseDelHost = computed(() =>
    this.movil() ? 'grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4' : 'grid min-w-0 gap-3',
  );
}
