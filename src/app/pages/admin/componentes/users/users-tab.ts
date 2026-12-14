import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { UserSheetComponent } from './user-sheet';
import { UsersFachada } from './users.fachada';

@Component({
  selector: 'app-admin-users-tab',
  imports: [
    HlmBadge,
    HlmButton,
    AdminGridComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
    PagerComponent,
    UserSheetComponent,
  ],
  providers: [UsersFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <app-admin-panel [title]="f.i18n.t('admin.users.title')" [subtitle]="f.i18n.t('admin.users.subtitle')">
      <app-admin-lista-movil
        [filas]="f.filasMovil()"
        [cargando]="f.cargando()"
        [interactiva]="f.puedeEditar()"
        [etiqueta]="f.i18n.t('admin.users.title')"
        (elegida)="f.open($event)"
      />
      <app-admin-grid
        class="max-[599.98px]:hidden"
        [cargando]="f.cargando()"
        [hayDatos]="f.users().length > 0"
        [columnas]="5"
      >
        <fin-table
          data-tour="admin-usuarios"
          [columns]="f.columns()"
          [rows]="f.rows()"
          [pageSize]="15"
          [showFooter]="false"
          [tableLabel]="f.i18n.t('admin.users.title')"
          (rowSelected)="f.open($event['id'])"
        >
          <ng-template finCell="user" let-row>
            <div class="flex items-center gap-3">
              <span
                class="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary"
              >
                {{ f.labels.initials(row.raw.displayName) }}
              </span>
              <div class="flex min-w-0 flex-col">
                <b class="truncate text-sm">{{ row.raw.displayName }}</b>
                <small class="truncate text-xs text-muted-foreground">{{ row.raw.email }}</small>
              </div>
            </div>
          </ng-template>
          <ng-template finCell="organization" let-row>
            <span class="block max-w-full break-all">{{ row.organization }}</span>
            @if (f.hasPendingMove(row.raw)) {
              <span hlmBadge variant="secondary" class="ms-1">{{ f.i18n.t('admin.common.unsaved') }}</span>
            }
          </ng-template>
          <ng-template finCell="status" let-row>
            <span hlmBadge [variant]="f.isUserActive(row.raw) ? 'secondary' : 'outline'">{{ row.status }}</span>
            @if (f.userHasChanges(row.raw) && !f.hasPendingMove(row.raw)) {
              <span hlmBadge variant="secondary" class="ms-1">{{ f.i18n.t('admin.common.unsaved') }}</span>
            }
          </ng-template>
          <ng-template finCell="actions" let-row>
            @if (f.puedeEditar()) {
              <button
                hlmBtn
                variant="outline"
                size="sm"
                class="flex-none whitespace-nowrap max-[599.98px]:min-h-11"
                [attr.aria-label]="f.i18n.t('admin.organizations.manage') + ': ' + row.raw.displayName"
                (click)="$event.stopPropagation(); f.open(row.id)"
              >
                <fin-icon name="edit" /> {{ f.i18n.t('admin.organizations.manage') }}
              </button>
            }
          </ng-template>
        </fin-table>
      </app-admin-grid>
      @if (f.total() > f.pageSize) {
        <fin-pager
          [compactoEnMovil]="true"
          class="border-t border-border px-5 py-3"
          [page]="f.page()"
          [size]="f.pageSize"
          [total]="f.total()"
          [summary]="f.i18n.t('admin.users.countLabel', { count: f.users().length })"
          (pageChange)="f.cargarPagina($event)"
        />
      }
    </app-admin-panel>

    <app-user-sheet [user]="f.selected()" (closed)="f.selectedId.set(null)" />
  `,
})
export class UsersTabComponent {
  readonly f = inject(UsersFachada);
}
