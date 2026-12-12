import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { EmptyStateComponent } from '@ui/empty-state';
import { PagerComponent } from '@ui/pager';
import { SearchFieldComponent } from '@ui/search-field';
import { AdminFachada } from '@pages/admin/admin-fachada';
import { AdminStore } from '@pages/admin/admin.store';
import { FilaDeMiembroComponent } from './fila-de-miembro';

@Component({
  selector: 'app-lista-de-miembros',
  imports: [EmptyStateComponent, FilaDeMiembroComponent, PagerComponent, SearchFieldComponent],
  host: { class: 'flex min-w-0 flex-col gap-3', 'data-slot': 'lista-de-miembros' },
  template: `
    @if (conBuscador()) {
      <fin-search-field
        [placeholder]="i18n.t('admin.users.searchPlaceholder')"
        [value]="fachada.busqueda()"
        (valueChange)="fachada.buscar($event)"
      />
    }
    <ul
      data-tour="admin-usuarios"
      class="flex flex-col"
      [class]="movil() ? 'rounded-2xl bg-card px-1 shadow-card' : ''"
      [attr.aria-label]="i18n.t('admin.overview.members')"
    >
      @for (usuario of fachada.miembros(); track usuario.id) {
        <li class="border-b border-border last:border-b-0">
          <app-fila-de-miembro
            [usuario]="usuario"
            [abrible]="fachada.puedeAbrirUsuario()"
            [seleccionado]="fachada.usuarioId() === usuario.id"
            [movil]="movil()"
            (elegido)="fachada.elegirUsuario($event)"
          />
        </li>
      } @empty {
        @if (!store.loading()) {
          @if (movil()) {
            <li data-slot="lista-vacia">
              <fin-empty icon="people" [title]="i18n.t(fachada.claveDeListaVacia())" detail="" />
            </li>
          } @else {
            <li class="p-4 text-sm text-muted-foreground">{{ i18n.t(fachada.claveDeListaVacia()) }}</li>
          }
        }
      }
    </ul>
    @if (store.usersTotal() > store.usersSize) {
      <fin-pager
        [compactoEnMovil]="true"
        [page]="store.usersPage()"
        [size]="store.usersSize"
        [total]="store.usersTotal()"
        [summary]="i18n.t('admin.users.countLabel', { count: store.users().length })"
        (pageChange)="store.cargarUsuarios($event)"
      />
    }
  `,
})
export class ListaDeMiembrosComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
  readonly conBuscador = input(true);
  readonly movil = input(false);
}
