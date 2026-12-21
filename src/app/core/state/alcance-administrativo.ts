import { computed, inject, Injectable } from '@angular/core';
import { P } from '@core/modelo/permissions';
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
    () => !this.dePlataforma() && this.capacidades.allows(admin.organizacion.gestionar),
  );

  allows(permiso: string): boolean {
    if (this.deOrganizacion()) return permitidosEnOrganizacion.has(permiso);
    if (!this.superadministrador() && permiso.startsWith('administracion.')) return false;
    return this.capacidades.allows(permiso);
  }
}
