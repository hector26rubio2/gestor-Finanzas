import { Component, inject } from '@angular/core';
import { HojaComponent } from '@ui/hoja';
import { CifrasDePersonasComponent } from '../../../componentes/cifras-de-personas/cifras-de-personas';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { PersonasListaComponent } from '../../../componentes/lista-de-personas/lista-de-personas';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { SaldosPorPersonaComponent } from '../../../componentes/saldos-por-persona/saldos-por-persona';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-people-movil',
  imports: [
    HojaComponent,
    CifrasDePersonasComponent,
    AvisoOtrasMonedasComponent,
    PersonasListaComponent,
    PersonaFichaComponent,
    SaldosPorPersonaComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3.5 pb-8', 'data-slot': 'personas-movil' },
  template: `
    <fin-cifras-de-personas /><fin-personas-aviso-monedas class="empty:hidden" /><fin-personas-lista
      [seleccionadaId]="fachada.personaElegidaId()"
      (elegir)="fachada.elegirFila($event.id)"
    /><fin-saldos-por-persona /><fin-hoja
      [(abierta)]="fachada.panelAbierto"
      [titulo]="fachada.i18n.t('workspace.inspector.title.person')"
      ><fin-persona-ficha
    /></fin-hoja>
  `,
})
export class PeopleMovilComponent {
  protected readonly fachada = inject(PeopleFachada);
}
