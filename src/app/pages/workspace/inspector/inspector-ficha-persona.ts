import { Component, computed, inject, input } from '@angular/core';
import { InspectorAccionesComponent } from './inspector-acciones';
import { InspectorFichaGenericaComponent } from './inspector-ficha-generica';
import { InspectorHistorialPersonaComponent } from './inspector-historial-persona';
import { InspectorPersonaUltraComponent } from './inspector-persona-ultra';
import { InspectorFachada } from './inspector.fachada';

@Component({
  selector: 'app-inspector-ficha-persona',
  imports: [
    InspectorAccionesComponent,
    InspectorFichaGenericaComponent,
    InspectorHistorialPersonaComponent,
    InspectorPersonaUltraComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './inspector-ficha-persona.html',
})
export class InspectorFichaPersonaComponent {
  readonly ultra = input.required<boolean>();
  private readonly f = inject(InspectorFachada);
  protected readonly personaUltra = computed(() => (this.ultra() ? this.f.selectedPerson() : undefined));
  protected readonly mostrarDatos = computed(() => !this.f.cardPaymentMode());
}
