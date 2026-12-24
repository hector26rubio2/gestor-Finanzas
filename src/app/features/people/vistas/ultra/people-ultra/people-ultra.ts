import { Component, inject } from '@angular/core';
import { CifrasDePersonasComponent } from '../../../componentes/cifras-de-personas/cifras-de-personas';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { PersonasListaComponent } from '../../../componentes/lista-de-personas/lista-de-personas';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { SaldosPorPersonaComponent } from '../../../componentes/saldos-por-persona/saldos-por-persona';
import { ProximasCuotasComponent } from '../../../componentes/proximas-cuotas/proximas-cuotas';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-people-ultra',
  imports: [
    CifrasDePersonasComponent,
    AvisoOtrasMonedasComponent,
    PersonasListaComponent,
    PersonaFichaComponent,
    SaldosPorPersonaComponent,
    ProximasCuotasComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-8', 'data-slot': 'personas-ultra' },
  template: `
    <fin-cifras-de-personas /><fin-personas-aviso-monedas class="empty:hidden" />
    <div class="grid min-w-0 grid-cols-[minmax(22rem,1fr)_minmax(0,2fr)_minmax(22rem,1.1fr)] items-start gap-3.5">
      <fin-personas-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="fachada.elegirFila($event.id)" />
      <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-de-ficha">
        <fin-persona-ficha />
      </section>
      <div class="grid min-w-0 gap-3.5"><fin-saldos-por-persona /><fin-proximas-cuotas /></div>
    </div>
  `,
})
export class PeopleUltraComponent {
  protected readonly fachada = inject(PeopleFachada);
}
