import { Component, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { SearchFieldComponent } from '@ui/search-field';
import { IconComponent } from '@ui/icon';
import { AdminFachada, FiltroDeEstado } from '@pages/admin/admin.fachada';

@Component({
  selector: 'app-barra-de-usuarios',
  imports: [IconComponent, SearchFieldComponent],
  host: {
    class: 'flex min-w-0 flex-wrap items-center gap-3',
    role: 'toolbar',
    '[attr.aria-label]': 'i18n.t("admin.users.title")',
    'data-slot': 'barra-de-usuarios',
  },
  template: `
    <fin-search-field
      class="min-w-56 flex-1"
      [placeholder]="i18n.t('admin.users.searchPlaceholder')"
      [value]="fachada.busqueda()"
      (valueChange)="fachada.buscar($event)"
    />
    <select
      class="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium"
      [attr.aria-label]="i18n.t('admin.users.column.roles')"
      [value]="fachada.filtroRol()"
      (change)="fachada.aplicarFiltroDeRol($any($event.target).value)"
    >
      <option value="">{{ i18n.t('admin.users.role.all') }}</option>
      @for (rol of fachada.rolesDisponibles(); track rol) {
        <option [value]="rol">{{ rol }}</option>
      }
    </select>
    <select
      class="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium"
      [attr.aria-label]="i18n.t('admin.users.statusFilterAriaLabel')"
      [value]="fachada.filtroEstado()"
      (change)="fachada.aplicarFiltroDeEstado($any($event.target).value)"
    >
      @for (estado of estados; track estado.valor) {
        <option [value]="estado.valor">{{ i18n.t(estado.clave) }}</option>
      }
    </select>
    @if (fachada.hayFiltros()) {
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        (click)="fachada.limpiarFiltros()"
      >
        <fin-icon name="close" class="[--icon-size:16px]" />{{ i18n.t('admin.users.clearFilters') }}
      </button>
    }
  `,
})
export class BarraDeUsuariosComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly estados: readonly { valor: FiltroDeEstado; clave: string }[] = [
    { valor: 'todos', clave: 'admin.users.status.all' },
    { valor: 'activos', clave: 'admin.users.status.active' },
    { valor: 'desactivados', clave: 'admin.users.status.inactive' },
  ];
}
