import { Injectable } from '@angular/core';
import { API_ROUTES } from '@core/api/api-routes';

export const CABECERA_DE_ORGANIZACION = 'X-Organization-Id';

const RUTAS_QUE_ABREN_O_CAMBIAN_LA_SESION = ['/api/v1/auth/', `${API_ROUTES.session}/`];

@Injectable({ providedIn: 'root' })
export class OrganizacionDeLaSesion {
  private id: string | null = null;
  private revision = 0;

  get actual(): string | null {
    return this.id;
  }

  set actual(id: string | null) {
    if (id !== this.id) this.revision++;
    this.id = id;
  }

  get version(): number {
    return this.revision;
  }

  para(path: string): string | null {
    if (path === API_ROUTES.bootstrap || path === API_ROUTES.session) return null;
    return RUTAS_QUE_ABREN_O_CAMBIAN_LA_SESION.some((prefijo) => path.startsWith(prefijo)) ? null : this.actual;
  }
}
