import { Injectable, computed, inject, signal, untracked } from '@angular/core';
import { ApiAdminRole } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, CAPABILITIES } from '@core/state';
import { AdminStore } from '@pages/admin/admin.store';
import { BulkChange } from '@pages/admin/componentes/permission-picker/permission-picker';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

@Injectable()
export class RoleSheetFachada {
  private readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  private readonly permisos = inject(AdminPermissionsStore);
  private readonly caps = inject(CAPABILITIES);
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
  private contexto = '';
  private readonly permisosGuardados = signal<ReadonlySet<string>>(new Set());

  readonly groups = this.permisos.groups;
  readonly organizationOptions = this.store.organizationOptions;
  readonly puedeEditar = computed(() => this.caps.allows(P.administracion.roles.editar));
  readonly puedeEliminar = computed(() => this.caps.allows(P.administracion.roles.eliminar));

  readonly isChecked = (code: string): boolean => this.permissions().includes(code);
  readonly cambioPermiso = (code: string): boolean => this.isChecked(code) !== this.permisosGuardados().has(code);
  readonly edicionPermitida = computed(() =>
    this.role() ? this.puedeEditar() : this.caps.allows(P.administracion.roles.crear),
  );

  abrir(role: ApiAdminRole | null, creating: boolean): void {
    untracked(() => {
      const contexto = role ? role.organizationId + ':' + role.id : creating ? 'nuevo' : '';
      if (this.contexto === contexto) return;
      this.contexto = contexto;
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
    if (!this.edicionPermitida()) return;
    this.permissions.update((current) =>
      current.includes(code) ? current.filter((x) => x !== code) : [...current, code],
    );
  }

  markGroup(change: BulkChange): void {
    if (!this.edicionPermitida()) return;
    const codes = change.items.map((permission) => permission.code);
    this.permissions.update((current) => {
      const rest = current.filter((code) => !codes.includes(code));
      return change.value ? [...rest, ...codes] : rest;
    });
  }

  async guardar(): Promise<boolean> {
    if (!this.edicionPermitida() || !this.name().trim()) return false;
    if (!this.organizationId()) {
      this.app.toast.set(this.i18n.t('admin.toast.selectOrganization'));
      return false;
    }
    this.saving.set(true);
    try {
      await this.comandos.guardarRol(this.role()?.id ?? null, {
        organizationId: this.organizationId(),
        name: this.name(),
        description: this.description(),
        capabilities: [],
        permissions: this.permissions(),
      });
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
