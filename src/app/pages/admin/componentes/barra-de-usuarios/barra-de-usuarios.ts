import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { UiSelectComponent } from '@ui/select';
import { I18nService } from '@core/i18n';
import { SearchFieldComponent } from '@ui/search-field';
import { IconComponent } from '@ui/icon';
import { AdminFachada, FiltroDeEstado } from '@pages/admin/admin.fachada';

@Component({
  selector: 'app-barra-de-usuarios',
  imports: [FormsModule, HlmButton, HlmPopoverImports, IconComponent, SearchFieldComponent, UiSelectComponent],
  host: {
    class: 'flex min-w-0 flex-wrap items-center gap-3',
    role: 'toolbar',
    '[attr.aria-label]': 'i18n.t("admin.users.title")',
    'data-slot': 'barra-de-usuarios',
  },
  template: `
    <fin-search-field
      class="min-w-0 flex-1"
      [placeholder]="i18n.t('admin.users.searchPlaceholder')"
      [value]="fachada.busqueda()"
      (valueChange)="fachada.buscar($event)"
    />
    @if (tableta()) {
      <hlm-popover align="end">
        <button
          hlmPopoverTrigger
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-11 shrink-0 gap-2"
          data-slot="abrir-filtros-usuarios-tableta"
        >
          <fin-icon name="filter" /> {{ i18n.t('movements.filters.title') }}
          @if (cantidadDeFiltros()) {
            <span class="rounded-full bg-accent px-1.5 text-xs">{{ cantidadDeFiltros() }}</span>
          }
        </button>
        <div *hlmPopoverPortal hlmPopoverContent class="grid w-[min(20rem,calc(100vw-2rem))] gap-3 p-3">
          <label class="grid gap-1 text-sm">
            <span>{{ i18n.t('admin.users.column.roles') }}</span>
            <fin-select
              [ariaLabel]="i18n.t('admin.users.column.roles')"
              [options]="opcionesDeRol()"
              [ngModel]="fachada.filtroRol()"
              (ngModelChange)="fachada.aplicarFiltroDeRol($event)"
            />
          </label>
          <label class="grid gap-1 text-sm">
            <span>{{ i18n.t('admin.users.statusFilterAriaLabel') }}</span>
            <fin-select
              [ariaLabel]="i18n.t('admin.users.statusFilterAriaLabel')"
              [options]="opcionesDeEstado()"
              [ngModel]="fachada.filtroEstado()"
              (ngModelChange)="fachada.aplicarFiltroDeEstado($event)"
            />
          </label>
          @if (fachada.hayFiltros()) {
            <button hlmBtn variant="ghost" type="button" class="min-h-11" (click)="fachada.limpiarFiltros()">
              {{ i18n.t('admin.users.clearFilters') }}
            </button>
          }
        </div>
      </hlm-popover>
    } @else if (ultrawide()) {
      <fin-select
        class="min-w-44"
        [ariaLabel]="i18n.t('admin.users.column.roles')"
        [options]="opcionesDeRol()"
        [ngModel]="fachada.filtroRol()"
        (ngModelChange)="fachada.aplicarFiltroDeRol($event)"
      />
      <fin-select
        class="min-w-40"
        [ariaLabel]="i18n.t('admin.users.statusFilterAriaLabel')"
        [options]="opcionesDeEstado()"
        [ngModel]="fachada.filtroEstado()"
        (ngModelChange)="fachada.aplicarFiltroDeEstado($event)"
      />
    } @else {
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
    }
    @if (!tableta() && fachada.hayFiltros()) {
      <button
        hlmBtn
        variant="ghost"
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
  readonly ultrawide = input(false);
  readonly tableta = input(false);
  protected readonly cantidadDeFiltros = computed(
    () => Number(!!this.fachada.filtroRol()) + Number(this.fachada.filtroEstado() !== 'todos'),
  );
  protected readonly opcionesDeRol = computed(() => [
    { value: '', label: this.i18n.t('admin.users.role.all') },
    ...this.fachada.rolesDisponibles().map((rol) => ({ value: rol, label: rol })),
  ]);
  protected readonly opcionesDeEstado = computed(() =>
    this.estados.map(({ valor, clave }) => ({ value: valor, label: this.i18n.t(clave) })),
  );
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly estados: readonly { valor: FiltroDeEstado; clave: string }[] = [
    { valor: 'todos', clave: 'admin.users.status.all' },
    { valor: 'activos', clave: 'admin.users.status.active' },
    { valor: 'desactivados', clave: 'admin.users.status.inactive' },
  ];
}
