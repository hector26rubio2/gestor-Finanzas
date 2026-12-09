import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ChipFiltroComponent } from '@ui/chips';
import { AdminFachada, FiltroDeEstado } from '@pages/admin/admin-fachada';

@Component({
  selector: 'app-chips-de-miembros',
  imports: [ChipFiltroComponent],
  host: { class: 'no-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 py-1', 'data-slot': 'chips-de-miembros' },
  template: `
    @for (estado of estados; track estado.valor) {
      <fin-chip-filtro
        [activo]="fachada.filtroEstado() === estado.valor"
        (pulsado)="fachada.filtroEstado.set(estado.valor)"
      >
        {{ i18n.t(estado.clave) }}
      </fin-chip-filtro>
    }
    @for (rol of fachada.rolesDisponibles(); track rol) {
      <fin-chip-filtro
        [activo]="fachada.filtroRol() === rol"
        (pulsado)="fachada.filtroRol.set(fachada.filtroRol() === rol ? '' : rol)"
      >
        {{ rol }}
      </fin-chip-filtro>
    }
  `,
})
export class ChipsDeMiembrosComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly estados: readonly { valor: FiltroDeEstado; clave: string }[] = [
    { valor: 'todos', clave: 'admin.users.status.all' },
    { valor: 'activos', clave: 'admin.users.status.active' },
    { valor: 'desactivados', clave: 'admin.users.status.inactive' },
  ];
}
