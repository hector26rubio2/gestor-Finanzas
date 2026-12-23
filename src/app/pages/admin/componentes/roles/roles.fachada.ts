import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, FEATURES } from '@core/state';
import { TableColumn } from '@ui/data-table';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { FilaMovilAdmin } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

const normalizar = (texto: string): string => texto.trim().toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

@Injectable()
export class RolesFachada {
  private readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  private readonly permisos = inject(AdminPermissionsStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly features = inject(FEATURES);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);

  readonly rolEnRevision = signal<string | null>(null);
  readonly filtroDePermisos = signal('');
  readonly rolSeleccionado = computed(() => this.store.roles().find((rol) => rol.id === this.rolEnRevision()) ?? null);
  private readonly permisosPorCodigo = computed(() => new Map(this.permisos.catalog().map((p) => [p.code, p])));
  readonly permisosDelRol = computed(() => {
    const buscar = normalizar(this.filtroDePermisos());
    const modulos = new Map<string, { code: string; description: string; action: string }[]>();
    for (const codigo of new Set(this.rolSeleccionado()?.permissions ?? [])) {
      const descriptor = this.permisosPorCodigo().get(codigo);
      const modulo = codigo.split('.')[0];
      const etiqueta = this.labels.resource(modulo);
      const description = descriptor?.description ?? codigo;
      const action = descriptor ? this.labels.action(descriptor) : (codigo.split('.').at(-1) ?? '');
      if (buscar && !normalizar([codigo, etiqueta, description, action].join(' ')).includes(buscar)) continue;
      const lista = modulos.get(modulo) ?? [];
      lista.push({ code: codigo, description, action });
      modulos.set(modulo, lista);
    }
    return [...modulos]
      .map(([id, acciones]) => ({
        id,
        nombre: this.labels.resource(id),
        acciones: acciones.sort((a, b) => a.action.localeCompare(b.action) || a.code.localeCompare(b.code)),
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  });

  readonly editing = signal<ApiAdminRole | null>(null);
  readonly creating = signal(false);
  readonly deleting = signal<ApiAdminRole | null>(null);

  readonly falloRoles = this.store.falloRoles;
  readonly cargando = this.store.loading;
  readonly total = this.store.rolesTotal;
  readonly page = this.store.rolesPage;
  readonly pageSize = this.store.rolesSize;
  readonly hayRoles = computed(() => this.store.roles().length > 0);

  readonly puedeCrear = computed(() => this.caps.allows(P.administracion.roles.crear));
  readonly puedeAbrirCreacion = computed(
    () => this.puedeCrear() && !!this.store.organizacionActual() && !this.editing(),
  );
  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.roles.editar));
  readonly puedeEliminar = computed(() => this.caps.allows(P.administracion.roles.eliminar));
  readonly mostrarCatalogo = computed(
    () =>
      this.caps.allows(P.administracion.capacidades.listar) &&
      this.features.enabled('admin.permissionCatalog') &&
      this.permisos.catalog().length > 0,
  );

  readonly resumen = computed(() => this.i18n.t('admin.roles.countLabel', { count: this.store.rolesTotal() }));

  readonly columns = computed<TableColumn[]>(() => [
    { key: 'role', label: this.i18n.t('admin.roles.column.role') },
    { key: 'organization', label: this.i18n.t('admin.roles.drawer.organizationLabel') },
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

  isRoleActive(role: ApiAdminRole): boolean {
    return this.store.isRoleActive(role);
  }

  setRoleActive(role: ApiAdminRole, value: boolean): void {
    this.store.setRoleActive(role, value);
  }

  cargarPagina(page: number): void {
    void this.store.cargarRoles(page);
  }

  revisarRol(id: string): void {
    this.rolEnRevision.set(id);
    this.filtroDePermisos.set('');
  }

  editarPorId(id: string): void {
    const role = this.store.roles().find((candidate) => candidate.id === id);
    if (role?.editable === false) this.revisarRol(id);
    else if (role) this.editing.set(role);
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
