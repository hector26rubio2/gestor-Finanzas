import { computed, inject, Injectable } from '@angular/core';
import { DELEGACIONES_DE_ORGANIZACION, P } from '@core/modelo/permissions';
import { CAPABILITIES } from './store';

const admin = P.administracion;
const permitidosEnOrganizacion = new Set<string>([
  admin.ver,
  admin.usuarios.listar,
  admin.usuarios.editar,
  admin.organizaciones.listar,
  admin.organizaciones.editar,
  admin.roles.listar,
  admin.roles.crear,
  admin.roles.editar,
  admin.roles.eliminar,
  admin.capacidades.listar,
  admin.banderas.listar,
  admin.banderas.editar,
  admin.auditoria.listar,
  admin.errores.listar,
  admin.errores.editar,
]);

@Injectable({ providedIn: 'root' })
export class AlcanceAdministrativo {
  private readonly capacidades = inject(CAPABILITIES);
  readonly superadministrador = computed(() => this.capacidades.allows('superadmin'));
  readonly dePlataforma = this.superadministrador;
  readonly deOrganizacion = computed(
    () => !this.dePlataforma() && DELEGACIONES_DE_ORGANIZACION.some((code) => this.capacidades.allows(code)),
  );
  readonly gestionCompleta = computed(
    () => this.deOrganizacion() && this.capacidades.allows(admin.organizacion.gestionar),
  );
  readonly puedeInvitar = computed(
    () =>
      this.deOrganizacion() && (this.gestionCompleta() || this.capacidades.allows(admin.roles.delegar.invitaciones)),
  );

  allows(permiso: string): boolean {
    if (this.deOrganizacion()) {
      if (permiso === admin.roles.delegar.invitaciones) return this.puedeInvitar();
      if (this.gestionCompleta()) return permitidosEnOrganizacion.has(permiso);
      if (permiso === admin.ver || permiso === admin.organizaciones.listar) return true;
      if (permiso === admin.banderas.listar || permiso === admin.banderas.editar)
        return this.capacidades.allows(admin.roles.delegar.banderas);
      if (permiso === admin.auditoria.listar) return this.capacidades.allows(admin.roles.delegar.auditoria);
      return false;
    }
    if (!this.superadministrador() && permiso.startsWith('administracion.')) return false;
    return this.capacidades.allows(permiso);
  }
}
