import { Component, inject } from '@angular/core';
import { CifrasDePersonasComponent } from '../../../componentes/cifras-de-personas/cifras-de-personas';
import { AvisoOtrasMonedasComponent } from '../../../componentes/aviso-otras-monedas/aviso-otras-monedas';
import { DirectorioDePersonasComponent } from '../../../componentes/directorio-de-personas/directorio-de-personas';
import { PersonasListaComponent } from '../../../componentes/lista-de-personas/lista-de-personas';
import { PersonaFichaComponent } from '../../../componentes/ficha-de-persona/ficha-de-persona';
import { SaldosPorPersonaComponent } from '../../../componentes/saldos-por-persona/saldos-por-persona';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { PeopleFachada } from '../../../people.fachada';

@Component({
  selector: 'app-people-tableta',
  imports: [
    CifrasDePersonasComponent,
    AvisoOtrasMonedasComponent,
    DirectorioDePersonasComponent,
    PersonasListaComponent,
    PersonaFichaComponent,
    SaldosPorPersonaComponent,
    SheetPanelComponent,
  ],
  host: {
    class: 'grid min-w-0 content-start gap-3.5 pb-8',
    'data-slot': 'personas-tableta',
    '[attr.data-orientacion]': 'fachada.orientacion()',
  },
  template: `
    <fin-cifras-de-personas /><fin-personas-aviso-monedas class="empty:hidden" />
    @if (fachada.horizontal()) {
      <div class="grid min-w-0 items-start gap-3.5 grid-cols-[minmax(17rem,1fr)_minmax(0,1.9fr)]">
        <fin-personas-lista [seleccionadaId]="fachada.personaElegidaId()" (elegir)="fachada.elegirFila($event.id)" />
        <section class="min-w-0 rounded-card bg-card p-4 shadow-card" data-slot="panel-de-ficha">
          <fin-persona-ficha />
        </section>
      </div>
    } @else {
      <fin-directorio-de-personas />
    }
    <fin-saldos-por-persona /><fin-sheet-panel
      [open]="fachada.panelAbierto()"
      [title]="fachada.i18n.t('workspace.inspector.title.person')"
      (closed)="fachada.panelAbierto.set(false)"
      ><fin-persona-ficha
    /></fin-sheet-panel>
  `,
})
export class PeopleTabletaComponent {
  protected readonly fachada = inject(PeopleFachada);
}
