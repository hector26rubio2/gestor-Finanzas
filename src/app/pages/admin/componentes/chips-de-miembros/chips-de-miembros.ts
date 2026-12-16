import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ChipFiltroComponent } from '@ui/chips';
import { AdminFachada, FiltroDeEstado } from '@pages/admin/admin.fachada';

@Component({
  selector: 'app-chips-de-miembros',
  imports: [ChipFiltroComponent],
  host: {
    '[class]': 'envolver() ? "block min-w-0" : "no-scrollbar -mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 py-1"',
    'data-slot': 'chips-de-miembros',
  },
  template: `
    @if (envolver()) {
      <div class="grid gap-4">
        <section class="grid gap-2">
          <h3 class="text-xs font-semibold text-muted-foreground">{{ i18n.t('admin.users.column.status') }}</h3>
          <div class="flex flex-wrap gap-2">
            @for (estado of estados; track estado.valor) {
              <fin-chip-filtro
                [activo]="fachada.filtroEstado() === estado.valor"
                (pulsado)="fachada.aplicarFiltroDeEstado(estado.valor)"
              >
                {{ i18n.t(estado.clave) }}
              </fin-chip-filtro>
            }
          </div>
        </section>
        @if (fachada.rolesDisponibles().length) {
          <section class="grid gap-2">
            <h3 class="text-xs font-semibold text-muted-foreground">{{ i18n.t('admin.users.column.roles') }}</h3>
            <div class="flex flex-wrap gap-2">
              @for (rol of fachada.rolesDisponibles(); track rol) {
                <fin-chip-filtro
                  [activo]="fachada.filtroRol() === rol"
                  (pulsado)="fachada.aplicarFiltroDeRol(fachada.filtroRol() === rol ? '' : rol)"
                >
                  {{ rol }}
                </fin-chip-filtro>
              }
            </div>
          </section>
        }
      </div>
    } @else {
      @for (estado of estados; track estado.valor) {
        <fin-chip-filtro
          [activo]="fachada.filtroEstado() === estado.valor"
          (pulsado)="fachada.aplicarFiltroDeEstado(estado.valor)"
        >
          {{ i18n.t(estado.clave) }}
        </fin-chip-filtro>
      }
      @for (rol of fachada.rolesDisponibles(); track rol) {
        <fin-chip-filtro
          [activo]="fachada.filtroRol() === rol"
          (pulsado)="fachada.aplicarFiltroDeRol(fachada.filtroRol() === rol ? '' : rol)"
        >
          {{ rol }}
        </fin-chip-filtro>
      }
    }
  `,
})
export class ChipsDeMiembrosComponent {
  readonly envolver = input(false);
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly estados: readonly { valor: FiltroDeEstado; clave: string }[] = [
    { valor: 'todos', clave: 'admin.users.status.all' },
    { valor: 'activos', clave: 'admin.users.status.active' },
    { valor: 'desactivados', clave: 'admin.users.status.inactive' },
  ];
}
