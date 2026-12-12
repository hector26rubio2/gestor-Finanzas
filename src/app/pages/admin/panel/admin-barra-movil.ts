import { Component, input, output } from '@angular/core';
import { AdminBotonFiltrosComponent } from './admin-boton-filtros';

@Component({
  selector: 'app-admin-barra-movil',
  imports: [AdminBotonFiltrosComponent],
  host: { class: 'flex min-w-0 items-center gap-2 min-[600px]:hidden', 'data-slot': 'barra-movil' },
  template: `
    <ng-content />
    <app-admin-boton-filtros [activos]="activos()" (abrir)="abrirFiltros.emit()" />
  `,
})
export class AdminBarraMovilComponent {
  readonly activos = input(0);
  readonly abrirFiltros = output<void>();
}
