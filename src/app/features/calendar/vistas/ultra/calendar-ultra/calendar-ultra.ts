import { Component } from '@angular/core';
import { AccionesDePaginaDirective } from '@shared/acciones-de-pagina';
import { ColumnaLateralDeCalendarioComponent } from '../../../componentes/columna-lateral-de-calendario/columna-lateral-de-calendario';
import { CabeceraDeCalendarioComponent } from '../../../componentes/cabecera-de-calendario/cabecera-de-calendario';
import { VistaDeCalendarioComponent } from '../../../componentes/vista-de-calendario/vista-de-calendario';

@Component({
  selector: 'app-calendar-ultra',
  imports: [
    AccionesDePaginaDirective,
    CabeceraDeCalendarioComponent,
    ColumnaLateralDeCalendarioComponent,
    VistaDeCalendarioComponent,
  ],
  host: { class: 'flex min-h-0 min-w-0 flex-1 items-stretch gap-4', 'data-slot': 'calendario-ultra' },
  template: `
    <ng-template finAccionesDePagina>
      <app-cabecera-de-calendario [enCabecera]="true" />
    </ng-template>
    <section
      class="grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(0,1fr)_clamp(22rem,26vw,36rem)] gap-3.5 self-stretch"
      data-slot="calendario"
    >
      <div class="flex min-h-0 flex-col overflow-hidden rounded-card border border-border bg-card shadow-card">
        <div class="relative min-h-0 flex-1 overflow-y-auto" data-slot="cuerpo-del-calendario">
          <app-vista-de-calendario [columnasDelAnio]="4" />
        </div>
      </div>
      <app-columna-lateral-de-calendario />
    </section>
  `,
})
export class CalendarUltraComponent {}
