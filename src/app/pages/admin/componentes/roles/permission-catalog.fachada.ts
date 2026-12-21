import { AlcanceAdministrativo } from '@core/state/alcance-administrativo';
import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiPermissionDescriptor } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase();

@Injectable()
export class PermissionCatalogFachada {
  private readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly puedeEditar = inject(AlcanceAdministrativo).allows(P.administracion.capacidades.editar);
  readonly total = computed(() => this.permisos.catalog().length);
  readonly abierto = signal(false);
  readonly editando = signal<ApiPermissionDescriptor | null>(null);
  readonly filtro = signal('');
  readonly borradores = signal<Readonly<Partial<Record<string, string>>>>({});
  readonly guardando = signal<string | null>(null);
  readonly visibles = computed(() => {
    const texto = normalizar(this.filtro().trim());
    return this.permisos
      .catalog()
      .filter(
        (permiso) =>
          !texto ||
          normalizar(
            `${permiso.code} ${permiso.description} ${this.labels.resource(permiso.resource)} ${this.labels.action(permiso)}`,
          ).includes(texto),
      );
  });

  readonly grupos = computed(() => {
    const porRecurso = new Map<string, ApiPermissionDescriptor[]>();
    for (const permiso of this.visibles()) {
      const lista = porRecurso.get(permiso.resource) ?? [];
      lista.push(permiso);
      porRecurso.set(permiso.resource, lista);
    }
    return [...porRecurso].map(([recurso, permisos]) => ({ recurso, permisos }));
  });

  editar(permiso: ApiPermissionDescriptor): void {
    if (this.puedeEditar) this.editando.set(permiso);
  }

  cancelar(): void {
    const actual = this.editando();
    if (actual) this.borradores.update((actuales) => ({ ...actuales, [actual.code]: undefined }));
    this.editando.set(null);
  }

  async guardarYCerrar(permiso: ApiPermissionDescriptor): Promise<void> {
    if (await this.guardar(permiso)) this.editando.set(null);
  }

  async restablecerYCerrar(permiso: ApiPermissionDescriptor): Promise<void> {
    if (await this.restablecer(permiso)) this.editando.set(null);
  }

  escribir(code: string, valor: string): void {
    this.borradores.update((actuales) => ({ ...actuales, [code]: valor }));
  }

  cambiado(permiso: ApiPermissionDescriptor): boolean {
    const borrador = this.borradores()[permiso.code];
    return borrador !== undefined && borrador.trim() !== permiso.description;
  }

  async guardar(permiso: ApiPermissionDescriptor): Promise<boolean> {
    if (!this.puedeEditar) return false;
    if (!this.cambiado(permiso)) return true;
    return this.enviar(permiso.code, this.borradores()[permiso.code] ?? '');
  }

  async restablecer(permiso: ApiPermissionDescriptor): Promise<boolean> {
    return this.enviar(permiso.code, '');
  }

  private async enviar(code: string, descripcion: string): Promise<boolean> {
    this.guardando.set(code);
    try {
      await this.permisos.guardarDescripcion(code, descripcion);
      this.borradores.update((actuales) => ({ ...actuales, [code]: undefined }));
      return true;
    } catch {
      return false;
    } finally {
      this.guardando.set(null);
    }
  }
}
