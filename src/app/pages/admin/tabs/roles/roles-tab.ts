import { Component, computed, inject, signal } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES, AppStore, FEATURES } from '@core/state';
import { ChipEstadoComponent } from '@ui/chips';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { OptionRowComponent } from '@ui/option-row';
import { PagerComponent } from '@ui/pager';
import { Pantalla } from '@ui/pantalla';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminGridComponent } from '@pages/admin/panel/admin-grid';
import { AdminPanelComponent } from '@pages/admin/panel/admin-panel';
import { FilaDeListaComponent } from '@pages/admin/partes/fila-de-lista';
import { PermissionCatalogComponent } from './permission-catalog';
import { RoleSheetComponent } from './role-sheet';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Component({
  selector: 'app-admin-roles-tab',
  imports: [
    HlmBadge,
    HlmButton,
    HlmSwitch,
    AdminGridComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    ChipEstadoComponent,
    ConfirmDialogComponent,
    FilaDeListaComponent,
    HojaComponent,
    IconComponent,
    OptionRowComponent,
    PagerComponent,
    RoleSheetComponent,
    PermissionCatalogComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    @if (pantalla.dispositivo() === 'movil') {
      <section class="flex min-w-0 flex-col gap-3" data-slot="roles-movil">
        @if (caps.allows(P.administracion.roles.crear)) {
          <button data-tour="admin-roles-crear" hlmBtn class="min-h-11 w-full" (click)="creating.set(true)">
            <fin-icon name="plus" /> {{ i18n.t('admin.roles.actions.create') }}
          </button>
        }
        <ul
          data-tour="admin-roles"
          data-slot="lista-movil-roles"
          class="overflow-hidden rounded-2xl border border-border bg-card px-1"
          [attr.aria-label]="i18n.t('admin.roles.title')"
        >
          @for (role of store.roles(); track role.id) {
            <li class="border-b border-border last:border-b-0">
              <app-fila-de-lista
                [titulo]="role.name"
                [detalle]="role.description || i18n.t('admin.roles.noDescription')"
                icono="shield"
                (abierta)="detalle.set(role)"
              >
                <fin-chip-estado [tono]="store.isRoleActive(role) ? 'exito' : 'neutro'">
                  {{ i18n.t(store.isRoleActive(role) ? 'admin.users.state.active' : 'admin.roles.inactiveBadge') }}
                </fin-chip-estado>
                <small class="text-xs text-muted-foreground">
                  {{ i18n.t('admin.roles.memberCount', { count: memberCount(role.id) }) }}
                </small>
              </app-fila-de-lista>
            </li>
          } @empty {
            @if (!store.loading()) {
              <li class="p-4 text-sm text-muted-foreground">{{ i18n.t('admin.roles.noDescription') }}</li>
            }
          }
        </ul>
        @if (store.rolesTotal() > store.rolesSize) {
          <fin-pager
            [page]="store.rolesPage()"
            [size]="store.rolesSize"
            [total]="store.rolesTotal()"
            [summary]="i18n.t('admin.roles.countLabel', { count: store.roles().length })"
            (pageChange)="store.cargarRoles($event)"
          />
        }
      </section>
      <fin-hoja [abierta]="!!detalle()" (abiertaChange)="!$event && detalle.set(null)" [titulo]="detalle()?.name ?? ''">
        @if (detalle(); as role) {
          <div class="flex min-w-0 flex-col gap-4" data-slot="detalle-movil-roles">
            <p class="text-sm text-muted-foreground [overflow-wrap:anywhere]">
              {{ role.description || i18n.t('admin.roles.noDescription') }}
            </p>
            <dl class="grid grid-cols-2 gap-3 text-sm">
              <div class="col-span-2 min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.roles.drawer.organizationLabel') }}</dt>
                <dd class="truncate font-medium" [attr.title]="role.organizationName">
                  {{ role.organizationName ?? '—' }}
                </dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.roles.column.members') }}</dt>
                <dd class="font-medium">{{ memberCount(role.id) }}</dd>
              </div>
              <div class="min-w-0">
                <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.roles.column.permissions') }}</dt>
                <dd class="font-medium">
                  {{ i18n.t('admin.roles.actionsCount', { count: role.permissions.length }) }}
                </dd>
              </div>
            </dl>
            <div class="flex flex-wrap gap-1.5">
              @for (recurso of resourcesOf(role); track recurso) {
                <span hlmBadge variant="secondary">{{ recurso }}</span>
              }
            </div>
            @if (caps.allows(P.administracion.roles.editar)) {
              <fin-option-row
                class="rounded-xl border border-border"
                [label]="i18n.t('admin.roles.column.active')"
                [checked]="store.isRoleActive(role)"
                (toggled)="store.setRoleActive(role, $event)"
              />
            }
            <div class="flex flex-col gap-2">
              @if (caps.allows(P.administracion.roles.editar)) {
                <button hlmBtn variant="outline" class="min-h-11" (click)="editarDesdeDetalle(role)">
                  <fin-icon name="edit" /> {{ i18n.t('admin.roles.actions.edit') }}
                </button>
              }
              @if (caps.allows(P.administracion.roles.eliminar) && !role.isSystem) {
                <button
                  hlmBtn
                  variant="destructive"
                  class="min-h-11"
                  [disabled]="memberCount(role.id) > 0"
                  (click)="borrarDesdeDetalle(role)"
                >
                  <fin-icon name="trash" /> {{ i18n.t('admin.roles.deleteAriaLabel') }}
                </button>
              }
            </div>
          </div>
        }
      </fin-hoja>
    } @else {
      <app-admin-panel [title]="i18n.t('admin.roles.title')" [subtitle]="i18n.t('admin.roles.subtitle')">
        <div panelActions class="flex flex-wrap items-center gap-2">
          @if (caps.allows(P.administracion.roles.crear)) {
            <button data-tour="admin-roles-crear" hlmBtn (click)="creating.set(true)">
              <fin-icon name="plus" /> {{ i18n.t('admin.roles.actions.create') }}
            </button>
          }
        </div>
        <app-admin-grid [cargando]="store.loading()" [hayDatos]="store.roles().length > 0" [columnas]="5">
          <fin-table
            data-tour="admin-roles"
            [columns]="columns()"
            [rows]="rows()"
            [selectable]="false"
            [pageSize]="15"
            [showFooter]="false"
            [tableLabel]="i18n.t('admin.roles.title')"
          >
            <ng-template finCell="role" let-row>
              <div class="flex items-center gap-3">
                <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                  <fin-icon name="shield" />
                </span>
                <span class="flex min-w-0 flex-col">
                  <b class="text-sm">{{ row.raw.name }}</b>
                  <small class="max-w-xs truncate text-xs text-muted-foreground">
                    {{ row.raw.description || i18n.t('admin.roles.noDescription') }}
                  </small>
                </span>
              </div>
            </ng-template>
            <ng-template finCell="permissions" let-row>
              <div class="flex flex-wrap gap-1.5">
                @for (recurso of resourcesOf(row.raw).slice(0, 2); track recurso) {
                  <span hlmBadge variant="secondary">{{ recurso }}</span>
                }
                @if (resourcesOf(row.raw).length > 2) {
                  <span hlmBadge variant="outline">{{
                    i18n.t('admin.roles.moreChip', { count: resourcesOf(row.raw).length - 2 })
                  }}</span>
                }
                <span hlmBadge variant="outline">{{
                  i18n.t('admin.roles.actionsCount', { count: row.raw.permissions.length })
                }}</span>
              </div>
            </ng-template>
            <ng-template finCell="active" let-row>
              <span class="flex items-center gap-2">
                @if (caps.allows(P.administracion.roles.editar)) {
                  <hlm-switch
                    [checked]="store.isRoleActive(row.raw)"
                    [aria-label]="
                      i18n.t(store.isRoleActive(row.raw) ? 'admin.roles.deactivate' : 'admin.roles.activate') +
                      ': ' +
                      row.raw.name
                    "
                    (checkedChange)="store.setRoleActive(row.raw, $event)"
                  />
                }
                <span class="text-xs text-muted-foreground">{{ row.active }}</span>
              </span>
            </ng-template>
            <ng-template finCell="actions" let-row>
              <span class="inline-flex items-center gap-2">
                @if (caps.allows(P.administracion.roles.editar)) {
                  <button hlmBtn variant="outline" size="sm" (click)="editing.set(row.raw)">
                    <fin-icon name="edit" /> {{ i18n.t('admin.roles.actions.edit') }}
                  </button>
                }
                @if (caps.allows(P.administracion.roles.eliminar) && !row.raw.isSystem) {
                  <button
                    hlmBtn
                    variant="destructive"
                    size="icon-sm"
                    [attr.aria-label]="i18n.t('admin.roles.deleteAriaLabel') + ': ' + row.raw.name"
                    [disabled]="row.members > 0"
                    [attr.title]="row.members > 0 ? i18n.t('admin.roles.inUse', { count: row.members }) : null"
                    (click)="pedirBorrado(row.raw)"
                  >
                    <fin-icon name="trash" />
                  </button>
                }
              </span>
            </ng-template>
          </fin-table>
        </app-admin-grid>
        @if (store.rolesTotal() > store.rolesSize) {
          <fin-pager
            class="border-t border-border px-5 py-3"
            [page]="store.rolesPage()"
            [size]="store.rolesSize"
            [total]="store.rolesTotal()"
            [summary]="i18n.t('admin.roles.countLabel', { count: store.roles().length })"
            (pageChange)="store.cargarRoles($event)"
          />
        }
      </app-admin-panel>
    }
    @if (
      caps.allows(P.administracion.capacidades.listar) &&
      features.enabled('admin.permissionCatalog') &&
      permisos.catalog().length
    ) {
      <app-admin-permission-catalog />
    }

    <app-role-sheet [role]="editing()" [creating]="creating()" (closed)="closeSheet()" />
    <fin-confirm-dialog
      [open]="!!deleting()"
      [title]="i18n.t('admin.roles.confirmDeleteTitle')"
      [description]="i18n.t('admin.roles.confirmDelete', { name: deleting()?.name ?? '' })"
      [confirmLabel]="i18n.t('admin.roles.deleteAriaLabel')"
      [cancelLabel]="i18n.t('admin.common.cancel')"
      (confirmed)="confirmDelete()"
      (dismissed)="deleting.set(null)"
    />
  `,
})
export class RolesTabComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  readonly caps = inject(CAPABILITIES);
  readonly features = inject(FEATURES);
  private readonly app = inject(AppStore);
  readonly pantalla = inject(Pantalla);
  readonly P = P;

  readonly detalle = signal<ApiAdminRole | null>(null);
  readonly editing = signal<ApiAdminRole | null>(null);
  readonly creating = signal(false);
  readonly deleting = signal<ApiAdminRole | null>(null);

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'role', label: this.i18n.t('admin.roles.column.role') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel'), facet: true },
    { key: 'members', label: this.i18n.t('admin.roles.column.members') },
    {
      key: 'permissions',
      label: this.i18n.t('admin.roles.column.permissions'),
      sortKey: 'permissionCount',
      hidden: true,
    },
    { key: 'active', label: this.i18n.t('admin.roles.column.active'), facet: true },
    { key: 'actions', label: this.i18n.t('admin.common.actions'), sortable: false, hideable: false },
  ]);

  readonly rows = computed(() =>
    this.store.roles().map((role) => ({
      id: role.id,
      role: `${role.name} ${role.description ?? ''}`,
      organization: role.organizationName ?? '—',
      members: this.memberCount(role.id),
      permissions: this.resourcesOf(role).join(' '),
      permissionCount: role.permissions.length,
      active: this.store.isRoleActive(role)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.roles.inactiveBadge'),
      raw: role,
    })),
  );

  resourcesOf(role: ApiAdminRole): readonly string[] {
    return [...new Set((role.permissions ?? []).map((code) => code.split('.')[0]))].sort();
  }

  memberCount(roleId: string): number {
    return this.store.users().filter((user) => user.memberships?.some((m) => m.roles.some((r) => r.id === roleId)))
      .length;
  }

  editarDesdeDetalle(role: ApiAdminRole): void {
    this.detalle.set(null);
    this.editing.set(role);
  }

  borrarDesdeDetalle(role: ApiAdminRole): void {
    this.detalle.set(null);
    this.pedirBorrado(role);
  }

  closeSheet(): void {
    this.editing.set(null);
    this.creating.set(false);
  }

  pedirBorrado(role: ApiAdminRole): void {
    const enUso = this.memberCount(role.id);
    if (enUso > 0) {
      this.app.toast.set(this.i18n.t('admin.roles.inUse', { count: enUso }));
      return;
    }
    this.deleting.set(role);
  }

  async confirmDelete(): Promise<void> {
    const role = this.deleting();
    this.deleting.set(null);
    if (!role) return;
    if (this.memberCount(role.id) > 0) return;
    try {
      await this.comandos.eliminarRol(role);
      this.app.toast.set(this.i18n.t('admin.toast.deleteRoleSucceeded', { name: role.name }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.deleteRoleFailedReason', { reason })
          : this.i18n.t('admin.toast.deleteRoleFailed'),
      );
    }
  }
}
