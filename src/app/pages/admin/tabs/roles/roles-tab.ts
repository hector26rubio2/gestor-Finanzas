import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES, AppStore, FEATURES } from '@core/state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { DataTableComponent, TableColumn, FinTableCellDirective } from '@ui/data-table';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { UiOption, UiSelectComponent } from '@ui/select';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminBarraMovilComponent } from '@pages/admin/panel/admin-barra-movil';
import { AdminPieMovilComponent } from '@pages/admin/panel/admin-pie-movil';
import { AdminGridComponent } from '@pages/admin/panel/admin-grid';
import { AdminListaMovilComponent, FilaMovilAdmin } from '@pages/admin/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/panel/admin-panel';
import { PermissionCatalogComponent } from './permission-catalog';
import { RoleSheetComponent } from './role-sheet';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Component({
  selector: 'app-admin-roles-tab',
  imports: [
    AdminPieMovilComponent,
    AdminBarraMovilComponent,
    FormsModule,
    HojaComponent,
    UiSelectComponent,
    HlmBadge,
    HlmButton,
    HlmSwitch,
    AdminGridComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    DataTableComponent,
    FinTableCellDirective,
    ConfirmDialogComponent,
    IconComponent,
    PagerComponent,
    RoleSheetComponent,
    PermissionCatalogComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  template: `
    <app-admin-panel [title]="i18n.t('admin.roles.title')" [subtitle]="i18n.t('admin.roles.subtitle')">
      <div panelActions class="flex flex-wrap items-center gap-2 max-[599.98px]:hidden">
        <fin-select
          class="w-64"
          [ngModel]="store.rolesOrganizationFilter()"
          (ngModelChange)="filtrarPorOrganizacion($event)"
          [options]="opcionesDeOrganizacion()"
          [ariaLabel]="i18n.t('admin.roles.filter.ariaLabel')"
        />
        @if (caps.allows(P.administracion.roles.crear)) {
          <button data-tour="admin-roles-crear" hlmBtn (click)="creating.set(true)">
            <fin-icon name="plus" /> {{ i18n.t('admin.roles.actions.create') }}
          </button>
        }
      </div>
      <app-admin-barra-movil
        class="pb-2"
        [activos]="store.rolesOrganizationFilter() ? 1 : 0"
        (abrirFiltros)="hojaDeFiltros.set(true)"
      />
      <fin-hoja [(abierta)]="hojaDeFiltros" [titulo]="i18n.t('admin.filters.sheetTitle')">
        <div class="grid gap-3">
          <fin-select
            [ngModel]="store.rolesOrganizationFilter()"
            (ngModelChange)="filtrarPorOrganizacion($event)"
            [options]="opcionesDeOrganizacion()"
            [ariaLabel]="i18n.t('admin.roles.filter.ariaLabel')"
          />
          <button hlmBtn type="button" class="min-h-11" (click)="hojaDeFiltros.set(false)">
            {{ i18n.t('admin.filters.done') }}
          </button>
        </div>
      </fin-hoja>
      <app-admin-lista-movil
        [filas]="filasMovil()"
        [cargando]="store.loading()"
        [interactiva]="caps.allows(P.administracion.roles.editar)"
        [etiqueta]="i18n.t('admin.roles.title')"
        (elegida)="editarPorId($event)"
      />
      <app-admin-grid
        class="max-[1279.98px]:hidden"
        [cargando]="store.loading()"
        [hayDatos]="store.roles().length > 0"
        [columnas]="5"
      >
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
          [compactoEnMovil]="true"
          class="border-t border-border px-5 py-3"
          [page]="store.rolesPage()"
          [size]="store.rolesSize"
          [total]="store.rolesTotal()"
          [summary]="resumen()"
          (pageChange)="store.cargarRoles($event)"
        />
      }
    </app-admin-panel>
    @if (
      caps.allows(P.administracion.capacidades.listar) &&
      features.enabled('admin.permissionCatalog') &&
      permisos.catalog().length
    ) {
      <app-admin-permission-catalog />
    }

    @if (caps.allows(P.administracion.roles.crear)) {
      <app-admin-pie-movil>
        <button hlmBtn data-slot="crear-rol" (click)="creating.set(true)">
          <fin-icon name="plus" /> {{ i18n.t('admin.roles.actions.create') }}
        </button>
      </app-admin-pie-movil>
    }

    <app-role-sheet
      [role]="editing()"
      [creating]="creating()"
      (closed)="closeSheet()"
      (deleteRequested)="closeSheet(); pedirBorrado($event)"
    />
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
  readonly P = P;

  readonly editing = signal<ApiAdminRole | null>(null);
  readonly creating = signal(false);
  readonly deleting = signal<ApiAdminRole | null>(null);
  readonly hojaDeFiltros = signal(false);

  readonly opcionesDeOrganizacion = computed<readonly UiOption[]>(() => [
    { value: '', label: this.i18n.t('admin.roles.filter.all') },
    ...this.store.organizations().map((org) => ({ value: org.id, label: org.name })),
  ]);

  readonly resumen = computed(() => this.i18n.t('admin.roles.countLabel', { count: this.store.rolesTotal() }));

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'role', label: this.i18n.t('admin.roles.column.role') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel'), facet: true },
    { key: 'members', label: this.i18n.t('admin.roles.column.members') },
    { key: 'permissions', label: this.i18n.t('admin.roles.column.permissions'), sortKey: 'permissionCount' },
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

  readonly filasMovil = computed<readonly FilaMovilAdmin[]>(() =>
    this.store.roles().map((role) => ({
      id: role.id,
      titulo: role.name,
      subtitulo:
        [role.organizationName, role.description].filter(Boolean).join(' · ') ||
        this.i18n.t('admin.roles.noDescription'),
      icono: 'shield',
      chip: this.store.isRoleActive(role)
        ? this.i18n.t('admin.users.state.active')
        : this.i18n.t('admin.roles.inactiveBadge'),
      tono: this.store.isRoleActive(role) ? 'exito' : 'neutro',
    })),
  );

  filtrarPorOrganizacion(organizationId: string): void {
    void this.store.cargarRoles(1, organizationId);
  }

  editarPorId(id: string): void {
    const role = this.store.roles().find((candidate) => candidate.id === id);
    if (role) this.editing.set(role);
  }

  resourcesOf(role: ApiAdminRole): readonly string[] {
    return [...new Set((role.permissions ?? []).map((code) => code.split('.')[0]))].sort();
  }

  memberCount(roleId: string): number {
    return this.store.users().filter((user) => user.memberships?.some((m) => m.roles.some((r) => r.id === roleId)))
      .length;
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
