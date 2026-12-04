import { Injectable } from '@angular/core';
import { API_ROUTES } from '@core/api/api-routes';

export const CABECERA_DE_ORGANIZACION = 'X-Organization-Id';

const RUTAS_QUE_ABREN_O_CAMBIAN_LA_SESION = ['/api/v1/auth/', `${API_ROUTES.session}/`];

@Injectable({ providedIn: 'root' })
export class OrganizacionDeLaSesion {
  actual: string | null = null;

  para(path: string): string | null {
    return RUTAS_QUE_ABREN_O_CAMBIAN_LA_SESION.some((prefijo) => path.startsWith(prefijo)) ? null : this.actual;
  }
}
