import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { RESOURCE_FEATURE } from '@pages/admin/componentes/permission-picker/permission-sections';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Injectable()
export class RoleSheetFachada {
  private readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  private readonly permisos = inject(AdminPermissionsStore);
  private readonly banderas = inject(AdminFlagsStore);
  private readonly caps = inject(AlcanceAdministrativo);
  private readonly app = inject(AppStore);
  readonly i18n = inject(I18nService);

  readonly role = signal<ApiAdminRole | null>(null);
  readonly creating = signal(false);
  readonly open = computed(() => this.creating() || !!this.role());

  readonly name = signal('');
  readonly description = signal('');
  readonly organizationId = signal('');
  readonly permissions = signal<readonly string[]>([]);
  readonly saving = signal(false);
  readonly guardado = signal<'changed' | 'unchanged' | 'different' | null>(null);
  private contexto = '';
  private readonly permisosGuardados = signal<ReadonlySet<string>>(new Set());

  readonly groups = computed(() => {
    if (!this.caps.deOrganizacion()) return this.permisos.groups();
    const concedidas = new Set(
      (this.banderas.organizationFlagsOf(this.organizationId()) ?? [])
        .filter((flag) => flag.isEnabled)
        .map((flag) => flag.key),
    );
    return this.permisos
      .groups()
      .filter(
        ({ name }) => name !== 'administracion' && (!RESOURCE_FEATURE[name] || concedidas.has(RESOURCE_FEATURE[name])),
      );
  });
  private readonly editables = computed(
    () => new Set(this.groups().flatMap(({ items }) => items.map(({ code }) => code))),
  );
  readonly cantidadVisible = computed(() => this.permissions().filter((code) => this.editables().has(code)).length);
  readonly organizationOptions = this.store.organizationOptions;
  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.roles.editar));
  readonly puedeEliminar = computed(() => this.caps.allows(P.administracion.roles.eliminar));

  readonly cambiosPendientes = computed(() => {
    if (!this.name().trim() || !this.organizationId()) return false;
    const rol = this.role();
    if (!rol) return this.creating();
    const actual = new Set(this.permissions());
    const guardados = this.permisosGuardados();
    return (
      this.name().trim() !== rol.name ||
      this.description().trim() !== (rol.description ?? '').trim() ||
      actual.size !== guardados.size ||
      [...actual].some((p) => !guardados.has(p))
    );
  });

  readonly isChecked = (code: string): boolean => this.permissions().includes(code);
  readonly cambioPermiso = (code: string): boolean => this.isChecked(code) !== this.permisosGuardados().has(code);
  readonly edicionPermitida = computed(() =>
    this.role()
      ? this.puedeEditar() && this.role()?.editable !== false
      : this.caps.allows(P.administracion.roles.crear),
  );

  abrir(role: ApiAdminRole | null, creating: boolean): void {
    untracked(() => {
      const contexto = role ? role.organizationId + ':' + role.id : creating ? 'nuevo' : '';
      if (this.contexto === contexto) return;
      this.contexto = contexto;
      this.guardado.set(null);
      this.role.set(role);
      this.creating.set(creating);
      this.name.set(role?.name ?? '');
      this.description.set(role?.description ?? '');
      this.organizationId.set(role?.organizationId ?? this.store.organizacionActual()?.id ?? '');
      const permisos = new Set(role?.permissions ?? []);
      this.permisosGuardados.set(permisos);
      this.permissions.set([...permisos]);
      if (!role && !creating) this.saving.set(false);
    });
  }

  isRoleActive(role: ApiAdminRole): boolean {
    return this.store.isRoleActive(role);
  }

  setRoleActive(role: ApiAdminRole, value: boolean): void {
    this.store.setRoleActive(role, value);
  }

  toggle(code: string): void {
    if (this.saving() || !this.edicionPermitida() || !this.editables().has(code)) return;
    this.permissions.update((current) =>
      current.includes(code) ? current.filter((x) => x !== code) : [...current, code],
    );
  }

  retirarPermisos(codigos: readonly string[]): void {
    if (this.saving() || !this.edicionPermitida()) return;
    const editables = this.editables();
    const retirar = new Set(codigos.filter((codigo) => editables.has(codigo)));
    this.permissions.update((actuales) => actuales.filter((codigo) => !retirar.has(codigo)));
  }

  async guardar(): Promise<boolean> {
    if (this.saving() || !this.edicionPermitida() || !this.cambiosPendientes()) return false;
    if (!this.organizationId()) {
      this.app.toast.set(this.i18n.t('admin.toast.selectOrganization'));
      return false;
    }
    const contexto = this.contexto;
    const anterior = this.role();
    const solicitados = new Set(this.permissions());
    this.guardado.set(null);
    this.saving.set(true);
    try {
      const guardado = await this.comandos.guardarRol(this.role()?.id ?? null, {
        organizationId: this.organizationId(),
        name: this.name(),
        description: this.description(),
        capabilities: [],
        permissions: this.permissions(),
      });
      if (this.contexto === contexto && this.role()) {
        this.role.set(guardado);
        this.name.set(guardado.name);
        this.description.set(guardado.description ?? '');
        const permisos = new Set(guardado.permissions);
        this.permisosGuardados.set(permisos);
        this.permissions.set([...permisos]);
      }
      if (this.contexto === contexto) {
        if (this.creating()) this.app.toast.set(this.i18n.t('admin.toast.roleSaved'));
        else {
          const actuales = new Set(guardado.permissions);
          const coinciden = solicitados.size === actuales.size && [...solicitados].every((p) => actuales.has(p));
          const permisosAnteriores = new Set(anterior?.permissions ?? []);
          const cambió =
            !anterior ||
            anterior.name !== guardado.name ||
            (anterior.description ?? '') !== (guardado.description ?? '') ||
            permisosAnteriores.size !== actuales.size ||
            [...permisosAnteriores].some((p) => !actuales.has(p));
          this.guardado.set(!coinciden ? 'different' : cambió ? 'changed' : 'unchanged');
        }
      }
      return true;
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.saveRoleFailedReason', { reason })
          : this.i18n.t('admin.toast.saveRoleFailed'),
      );
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
