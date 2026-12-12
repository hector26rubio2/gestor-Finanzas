import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdministrationApi, ApiAdminUser, ApiAuditEvent } from '@core/api';
import { P } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { ADMIN_TABS } from './admin-tabs';
import { AdminStore } from './admin.store';

export type FiltroDeEstado = 'todos' | 'activos' | 'desactivados';

const ESPERA_DE_BUSQUEDA_MS = 300;
const ACTIVIDAD_RECIENTE = 8;

@Injectable()
export class AdminFachada {
  readonly store = inject(AdminStore);
  private readonly api = inject(AdministrationApi);
  private readonly caps = inject(CAPABILITIES);

  readonly leaving = signal<((allowed: boolean) => void) | null>(null);
  readonly organizacionId = signal('');
  readonly seccionAbierta = signal(false);
  readonly busqueda = signal('');
  readonly filtroRol = signal('');
  readonly filtroEstado = signal<FiltroDeEstado>('todos');
  readonly usuarioId = signal<string | null>(null);
  readonly actividad = signal<readonly ApiAuditEvent[]>([]);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  readonly organizacionActual = computed(
    () =>
      this.store.organizations().find((organizacion) => organizacion.id === this.organizacionId()) ??
      this.store.organizations()[0] ??
      null,
  );

  readonly miembrosDeOrganizacion = computed(() => {
    const id = this.organizacionActual()?.id;
    return id
      ? this.store.users().filter((usuario) => this.store.targetOrganizationId(usuario) === id)
      : this.store.users();
  });

  readonly rolesDisponibles = computed(() => [
    ...new Set(this.miembrosDeOrganizacion().flatMap((usuario) => usuario.roles)),
  ]);

  readonly miembros = computed(() => {
    const rol = this.filtroRol();
    const estado = this.filtroEstado();
    return this.miembrosDeOrganizacion().filter((usuario) => {
      if (rol && !usuario.roles.includes(rol)) return false;
      if (estado === 'activos') return this.store.isUserActive(usuario);
      if (estado === 'desactivados') return !this.store.isUserActive(usuario);
      return true;
    });
  });

  readonly hayFiltros = computed(() => !!this.filtroRol() || this.filtroEstado() !== 'todos' || !!this.busqueda());

  readonly claveDeListaVacia = computed(() => (this.hayFiltros() ? 'admin.users.noResults' : 'admin.users.noMembers'));

  readonly usuario = computed<ApiAdminUser | null>(
    () => this.store.users().find((usuario) => usuario.id === this.usuarioId()) ?? null,
  );

  readonly puedeAbrirUsuario = computed(() => this.caps.allows(P.administracion.usuarios.editar));
  readonly secciones = computed(() => ADMIN_TABS.filter((tab) => this.caps.allows(tab.capability)));
  readonly etiquetaActual = computed(
    () => ADMIN_TABS.find((tab) => tab.id === this.store.tab())?.labelKey ?? 'admin.tabs.summary',
  );

  abrirSeccion(id: (typeof ADMIN_TABS)[number]['id']): void {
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
    this.temporizador = setTimeout(() => void this.store.cargarUsuarios(1, texto.trim()), ESPERA_DE_BUSQUEDA_MS);
  }

  limpiarFiltros(): void {
    this.filtroRol.set('');
    this.filtroEstado.set('todos');
    if (this.busqueda()) this.buscar('');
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
