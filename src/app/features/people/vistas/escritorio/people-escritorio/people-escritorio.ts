import { Component, inject } from '@angular/core';
import { CifrasDePersonasComponent } from '../../../componentes/cifras-de-personas/cifras-de-personas';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { DirectorioDePersonasComponent } from '../../../componentes/directorio-de-personas/directorio-de-personas';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { SaldosPorPersonaComponent } from '../../../componentes/saldos-por-persona/saldos-por-persona';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-people-escritorio',
  imports: [
    CifrasDePersonasComponent,
    AvisoOtrasMonedasComponent,
    DirectorioDePersonasComponent,
    PersonaFichaComponent,
    SaldosPorPersonaComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-8', 'data-slot': 'personas-escritorio' },
  template: `
    <fin-cifras-de-personas /><fin-personas-aviso-monedas class="empty:hidden" />
    <div class="grid min-w-0 items-start gap-3.5 min-[1000px]:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
      <div class="grid min-w-0 gap-3.5"><fin-directorio-de-personas /><fin-saldos-por-persona /></div>
      <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-de-ficha">
        <fin-persona-ficha />
      </section>
    </div>
  `,
})
export class PeopleEscritorioComponent {
  protected readonly fachada = inject(PeopleFachada);
}
