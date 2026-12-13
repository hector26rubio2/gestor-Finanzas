import { Component, computed, inject, signal } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES } from '@core/state';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { UserSheetComponent } from './user-sheet';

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
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <app-admin-panel [title]="i18n.t('admin.users.title')" [subtitle]="i18n.t('admin.users.subtitle')">
      <app-admin-lista-movil
        [filas]="filasMovil()"
        [cargando]="store.loading()"
        [interactiva]="caps.allows(P.administracion.usuarios.editar)"
        [etiqueta]="i18n.t('admin.users.title')"
        (elegida)="open($event)"
      />
      <app-admin-grid
        class="max-[599.98px]:hidden"
        [cargando]="store.loading()"
        [hayDatos]="store.users().length > 0"
        [columnas]="5"
      >
        <fin-table
          data-tour="admin-usuarios"
          [columns]="columns()"
          [rows]="rows()"
          [pageSize]="15"
          [showFooter]="false"
          [tableLabel]="i18n.t('admin.users.title')"
          (rowSelected)="open($event['id'])"
        >
          <ng-template finCell="user" let-row>
            <div class="flex items-center gap-3">
              <span
                class="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-primary"
              >
                {{ labels.initials(row.raw.displayName) }}
              </span>
              <div class="flex min-w-0 flex-col">
                <b class="truncate text-sm">{{ row.raw.displayName }}</b>
                <small class="truncate text-xs text-muted-foreground">{{ row.raw.email }}</small>
              </div>
            </div>
          </ng-template>
          <ng-template finCell="organization" let-row>
            <span class="block max-w-full break-all">{{ row.organization }}</span>
            @if (store.hasPendingMove(row.raw)) {
              <span hlmBadge variant="secondary" class="ms-1">{{ i18n.t('admin.common.unsaved') }}</span>
            }
          </ng-template>
          <ng-template finCell="status" let-row>
            <span hlmBadge [variant]="store.isUserActive(row.raw) ? 'secondary' : 'outline'">{{ row.status }}</span>
            @if (store.userHasChanges(row.raw) && !store.hasPendingMove(row.raw)) {
              <span hlmBadge variant="secondary" class="ms-1">{{ i18n.t('admin.common.unsaved') }}</span>
            }
          </ng-template>
          <ng-template finCell="actions" let-row>
            @if (caps.allows(P.administracion.usuarios.editar)) {
              <button
                hlmBtn
                variant="outline"
                size="sm"
                class="flex-none whitespace-nowrap max-[599.98px]:min-h-11"
                [attr.aria-label]="i18n.t('admin.organizations.manage') + ': ' + row.raw.displayName"
                (click)="$event.stopPropagation(); open(row.id)"
              >
                <fin-icon name="edit" /> {{ i18n.t('admin.organizations.manage') }}
              </button>
            }
          </ng-template>
        </fin-table>
      </app-admin-grid>
      @if (store.usersTotal() > store.usersSize) {
        <fin-pager
          [compactoEnMovil]="true"
          class="border-t border-border px-5 py-3"
          [page]="store.usersPage()"
          [size]="store.usersSize"
          [total]="store.usersTotal()"
          [summary]="i18n.t('admin.users.countLabel', { count: store.users().length })"
          (pageChange)="store.cargarUsuarios($event)"
        />
      }
    </app-admin-panel>

    <app-user-sheet [user]="selected()" (closed)="selectedId.set(null)" />
  `,
})
export class UsersTabComponent {
  readonly store = inject(AdminStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly caps = inject(CAPABILITIES);
  readonly P = P;

  readonly selectedId = signal<string | null>(null);

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'user', label: this.i18n.t('admin.users.column.user') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel'), facet: true },
    { key: 'status', label: this.i18n.t('admin.users.column.status'), facet: true },
    { key: 'roles', label: this.i18n.t('admin.users.column.roles'), facet: true },
    {
      key: 'capabilities',
      label: this.i18n.t('admin.users.column.capabilities'),
      essential: false,
      hidden: true,
    },
    {
      key: 'lastAccess',
      label: this.i18n.t('admin.users.column.lastAccess'),
      sortKey: 'lastAccessSort',
      essential: false,
    },
    { key: 'actions', label: this.i18n.t('admin.common.actions'), sortable: false, hideable: false },
  ]);

  readonly rows = computed(() =>
    this.store.users().map((user) => ({
      id: user.id,
      user: `${user.displayName} ${user.email}`,
      organization: this.organizationName(user),
      status: this.store.isUserActive(user)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.users.state.inactive'),
      roles: user.roles.join(', ') || this.i18n.t('admin.users.directAccess'),
      capabilities: `${user.capabilities.length} ${this.i18n.t('admin.users.assignedSuffix')}`,
      lastAccess: user.lastSeenAt ? this.labels.dateTime(user.lastSeenAt) : this.i18n.t('admin.users.noAccess'),
      lastAccessSort: user.lastSeenAt ?? '',
      raw: user,
    })),
  );

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.store.users().map((user) => ({
      id: user.id,
      titulo: user.displayName,
      subtitulo: user.email,
      avatar: user.displayName,
      chip: this.store.userHasChanges(user)
        ? this.i18n.t('admin.common.unsaved')
        : this.i18n.t(this.store.isUserActive(user) ? 'admin.users.state.active' : 'admin.users.state.inactive'),
      tono: this.store.userHasChanges(user) ? 'aviso' : this.store.isUserActive(user) ? 'exito' : 'neutro',
    })),
  );

  open(id: string): void {
    if (this.caps.allows(P.administracion.usuarios.editar)) this.selectedId.set(id);
  }

  organizationName(user: ApiAdminUser): string {
    const id = this.store.targetOrganizationId(user);
    return this.store.organizations().find((org) => org.id === id)?.name ?? '—';
  }

  readonly selected = computed<ApiAdminUser | null>(
    () => this.store.users().find((user) => user.id === this.selectedId()) ?? null,
  );
}
