import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { RangoDeAuditoria } from './rango-de-auditoria';

@Injectable({ providedIn: 'root' })
export class LimpiezaRegistrosApi {
  private readonly transport = inject(API_TRANSPORT);

  previsualizar(rango: RangoDeAuditoria) {
    return firstValueFrom(
      this.transport.request<RangoDeAuditoria & { count: number }>({
        path: '/api/v1/superadmin/audit/deletion-preview',
        method: 'POST',
        body: rango,
      }),
    );
  }

  eliminarAuditoria(rango: RangoDeAuditoria, expectedCount: number) {
    return firstValueFrom(
      this.transport.request<RangoDeAuditoria & { deleted: number }>({
        path: '/api/v1/superadmin/audit/delete',
        method: 'POST',
        body: { ...rango, expectedCount },
      }),
    );
  }

  eliminarError(id: string, organizationId: string) {
    return firstValueFrom(
      this.transport.request<void>({
        path: '/api/v1/superadmin/errors/' + encodeURIComponent(id),
        method: 'DELETE',
        params: { organizationId },
      }),
    );
  }
}
