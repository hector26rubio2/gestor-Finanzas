import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdministrationApi, ApiAdminRole, ApiAdminUser, ApiAuditEvent } from '@core/api';
import { P } from '@core/modelo';
import { ADMIN_TABS, pestanasDisponibles } from './admin-tabs';
import { AdminChange } from './admin-changes';
import { AdminLabels } from './admin-labels';
import { AdminStore } from './admin.store';
import { AdminCommands } from './stores/admin-commands';
import { AdminFlagsStore } from './stores/admin-flags.store';
import { AdminPermissionsStore } from './stores/admin-permissions.store';

export type FiltroDeEstado = 'todos' | 'activos' | 'desactivados';

const ESPERA_DE_BUSQUEDA_MS = 300;
const ACTIVIDAD_RECIENTE = 8;

@Injectable()
export class AdminFachada {
  private readonly store = inject(AdminStore);
  private readonly api = inject(AdministrationApi);
  private readonly caps = inject(AlcanceAdministrativo);
  readonly banderas = inject(AdminFlagsStore);
  readonly permisos = inject(AdminPermissionsStore);
  readonly comandos = inject(AdminCommands);
  readonly labels = inject(AdminLabels);

  readonly tab = this.store.tab;
  readonly loading = this.store.loading;
  readonly organizations = this.store.organizations;
  readonly organizationOptions = this.store.organizationOptions;
  readonly users = this.store.users;
  readonly usersPage = this.store.usersPage;
  readonly usersTotal = this.store.usersTotal;
  readonly usersSize = this.store.usersSize;
  readonly changes = this.store.changes;
  readonly count = this.store.count;
  readonly dirty = this.store.dirty;
  readonly failures = this.store.failures;
  readonly saving = this.store.saving;

  readonly leaving = signal<((allowed: boolean) => void) | null>(null);
  readonly organizacionId = this.store.organizacionId;
  readonly seccionAbierta = signal(false);
  readonly busqueda = signal('');
  readonly filtroRol = signal('');
  readonly filtroEstado = signal<FiltroDeEstado>('todos');
  readonly usuarioId = signal<string | null>(null);
  readonly actividad = signal<readonly ApiAuditEvent[]>([]);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  readonly organizacionActual = this.store.organizacionActual;

  readonly miembrosDeOrganizacion = computed(() => {
    const id = this.organizacionActual()?.id;
    return id
      ? this.store
          .users()
          .filter((usuario) =>
            this.store.hasPendingMove(usuario)
              ? this.store.targetOrganizationId(usuario) === id
              : usuario.memberships?.some((miembro) => miembro.organizationId === id) ||
                this.store.targetOrganizationId(usuario) === id,
          )
      : this.store.users();
  });

  readonly rolesDisponibles = computed(() => [
    ...new Set([
      ...this.store.rolesOf(this.organizacionActual()?.id).map((rol) => rol.name),
      ...this.miembrosDeOrganizacion().flatMap((usuario) => this.nombresDeRoles(usuario)),
      ...(this.filtroRol() ? [this.filtroRol()] : []),
    ]),
  ]);

  readonly miembros = computed(() => this.filtrarMiembros(this.miembrosDeOrganizacion()));

  readonly miembrosActuales = computed(() => {
    const id = this.organizacionActual()?.id;
    const usuarios = this.store.users();
    return this.filtrarMiembros(
      id
        ? usuarios.filter(
            (usuario) =>
              usuario.memberships?.some((membresia) => membresia.organizationId === id) ||
              this.store.userOrganizationId(usuario) === id,
          )
        : usuarios,
    );
  });

  private filtrarMiembros(usuarios: readonly ApiAdminUser[]): readonly ApiAdminUser[] {
    const rol = this.filtroRol();
    const estado = this.filtroEstado();
    return usuarios.filter((usuario) => {
      if (rol && !this.nombresDeRoles(usuario).includes(rol)) return false;
      if (estado === 'activos') return this.store.isUserActive(usuario);
      if (estado === 'desactivados') return !this.store.isUserActive(usuario);
      return true;
    });
  }

  private nombresDeRoles(usuario: ApiAdminUser): readonly string[] {
    const id = this.organizacionActual()?.id;
    const membresia = usuario.memberships?.find((m) => m.organizationId === id);
    return membresia ? membresia.roles.map((rol) => rol.name) : usuario.roles;
  }

  readonly hayFiltros = computed(() => !!this.filtroRol() || this.filtroEstado() !== 'todos' || !!this.busqueda());

  readonly claveDeListaVacia = computed(() => (this.hayFiltros() ? 'admin.users.noResults' : 'admin.users.noMembers'));

  readonly usuario = computed<ApiAdminUser | null>(
    () => this.store.users().find((usuario) => usuario.id === this.usuarioId()) ?? null,
  );

  readonly puedeAbrirUsuario = computed(() => this.caps.allows(P.administracion.usuarios.editar));
  readonly esSuperadmin = this.caps.superadministrador;
  readonly ambitoOrganizacion = this.caps.deOrganizacion;
  readonly secciones = computed(() => pestanasDisponibles(this.caps));
  readonly etiquetaActual = computed(
    () => ADMIN_TABS.find((tab) => tab.id === this.store.tab())?.labelKey ?? 'admin.tabs.summary',
  );

  permite(permiso: string): boolean {
    return this.caps.allows(permiso);
  }

  cargarUsuarios(...argumentos: Parameters<AdminStore['cargarUsuarios']>): Promise<void> {
    return this.store.cargarUsuarios(...argumentos);
  }

  rolesOf(organizationId: string | undefined): readonly ApiAdminRole[] {
    return this.store.rolesOf(organizationId);
  }

  cargarRolesDe(organizationId: string): Promise<void> {
    return this.store.cargarRolesDe(organizationId);
  }

  userOrganizationId(user: ApiAdminUser): string | undefined {
    return this.store.userOrganizationId(user);
  }

  targetOrganizationId(user: ApiAdminUser): string | undefined {
    return this.store.targetOrganizationId(user);
  }

  hasPendingMove(user: ApiAdminUser): boolean {
    return this.store.hasPendingMove(user);
  }

  userHasChanges(user: ApiAdminUser): boolean {
    return this.store.userHasChanges(user);
  }

  isUserActive(user: ApiAdminUser): boolean {
    return this.store.isUserActive(user);
  }

  estadoUsuario(user: ApiAdminUser): string {
    return this.labels.userStateKey(
      user,
      this.organizacionActual()?.id ?? this.userOrganizationId(user),
      this.isUserActive(user),
    );
  }

  userRoleIds(user: ApiAdminUser): readonly string[] {
    return this.store.userRoleIds(user);
  }

  effectivePermissions(user: ApiAdminUser): readonly string[] {
    return this.store.effectivePermissions(user);
  }

  userCurrentRoleIds(user: ApiAdminUser): readonly string[] {
    return this.store.userCurrentRoleIds(user);
  }

  userDestinationRoleId(user: ApiAdminUser): string | null {
    return this.store.userDestinationRoleId(user);
  }

  currentEffectivePermissions(user: ApiAdminUser): readonly string[] {
    return this.store.currentEffectivePermissions(user);
  }

  rolesDeTraslado(user: ApiAdminUser): readonly ApiAdminRole[] {
    return this.store.rolesDeTraslado(user);
  }

  rolAsignable(role: ApiAdminRole, organizationId: string): boolean {
    return this.store.rolAsignable(role, organizationId);
  }

  puedeCambiarRolAsignado(user: ApiAdminUser): boolean {
    return this.store.puedeCambiarRolAsignado(user);
  }

  setUserCurrentRole(user: ApiAdminUser, roleId: string): void {
    this.store.setUserCurrentRole(user, roleId);
  }

  setUserDestinationRole(user: ApiAdminUser, roleId: string): void {
    this.store.setUserDestinationRole(user, roleId);
  }

  setUserDestination(user: ApiAdminUser, organizationId: string): void {
    this.store.setUserDestination(user, organizationId);
  }

  cancelarTrasladoUsuario(user: ApiAdminUser): void {
    this.store.cancelarTrasladoUsuario(user);
  }

  organizacionesParaTraslado(user: ApiAdminUser) {
    const actual = this.store.userOrganizationId(user);
    const activas = new Set(
      this.store
        .organizations()
        .filter((org) => this.store.isOrganizationActive(org))
        .map((org) => org.id),
    );
    return this.organizationOptions().filter((opcion) => opcion.value === actual || activas.has(opcion.value));
  }

  setUserActive(user: ApiAdminUser, value: boolean): void {
    this.store.setUserActive(user, value);
  }

  setUserRole(user: ApiAdminUser, roleId: string): void {
    this.store.setUserRole(user, roleId);
  }

  setUserOrganization(user: ApiAdminUser, organizationId: string): void {
    this.store.setUserOrganization(user, organizationId, true);
  }

  descartar(): void {
    this.store.descartar();
  }

  describe(change: AdminChange): string {
    return this.store.describe(change);
  }

  async elegirOrganizacion(id: string): Promise<void> {
    if (!this.esSuperadmin() || !id || id === this.organizacionActual()?.id) return;
    if (this.temporizador) clearTimeout(this.temporizador);
    this.organizacionId.set(id);
    this.usuarioId.set(null);
    this.busqueda.set('');
    this.filtroRol.set('');
    this.filtroEstado.set('todos');
    this.store.filtroDeUsuarios.set({});
    this.store.users.set([]);
    this.store.usersTotal.set(0);
    this.store.usersPage.set(1);
    this.store.roles.set([]);
    this.store.rolesTotal.set(0);
    this.store.rolesPage.set(1);
    await Promise.all([this.store.cargarUsuarios(1, ''), this.store.cargarRolesDe(id)]);
  }

  abrirSeccion(id: (typeof ADMIN_TABS)[number]['id']): void {
    if (!this.secciones().some((seccion) => seccion.id === id)) return;
    this.store.tab.set(id);
    this.seccionAbierta.set(true);
  }

  volverAlInicio(): void {
    this.seccionAbierta.set(false);
    this.store.tab.set('summary');
    this.usuarioId.set(null);
  }

  elegirUsuario(id: string | null): void {
    if (id === null || this.puedeAbrirUsuario()) this.usuarioId.set(id);
  }

  async cargarActividad(userId: string | null): Promise<void> {
    if (!userId || !this.caps.allows(P.administracion.auditoria.listar)) {
      this.actividad.set([]);
      return;
    }
    try {
      const pagina = await firstValueFrom(this.api.superAdminAudit(1, ACTIVIDAD_RECIENTE, { userId }));
      if (this.usuarioId() === userId) this.actividad.set(pagina.items);
    } catch {
      this.actividad.set([]);
    }
  }

  buscar(texto: string): void {
    this.busqueda.set(texto);
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.store.cargarUsuarios(1, texto.trim());
    }, ESPERA_DE_BUSQUEDA_MS);
  }

  aplicarFiltroDeRol(rol: string): void {
    this.filtroRol.set(rol);
    this.recargarConFiltros();
  }

  aplicarFiltroDeEstado(estado: FiltroDeEstado): void {
    this.filtroEstado.set(estado);
    this.recargarConFiltros();
  }

  limpiarFiltros(): void {
    if (!this.hayFiltros()) return;
    this.filtroRol.set('');
    this.filtroEstado.set('todos');
    this.busqueda.set('');
    this.recargarConFiltros();
  }

  private recargarConFiltros(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
    const role = this.filtroRol();
    const estado = this.filtroEstado();
    this.store.filtroDeUsuarios.set({
      ...(role ? { role } : {}),
      ...(estado !== 'todos' ? { isActive: estado === 'activos' } : {}),
    });
    void this.store.cargarUsuarios(1, this.busqueda().trim());
  }

  puedeSalir(): boolean | Promise<boolean> {
    if (!this.store.dirty()) return true;
    return new Promise<boolean>((resolve) => this.leaving.set(resolve));
  }

  resolverSalida(allowed: boolean): void {
    const resolve = this.leaving();
    if (!resolve) return;
    this.leaving.set(null);
    resolve(allowed);
  }
}
