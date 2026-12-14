import { Injectable, inject } from '@angular/core';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Injectable()
export class PermissionSectionsFachada {
  private readonly banderas = inject(AdminFlagsStore);

  funcionesDeshabilitadas(organizationId: string | null): ReadonlySet<string> {
    const flags = organizationId ? this.banderas.organizationFlagsOf(organizationId) : undefined;
    return new Set((flags ?? []).filter((flag) => !flag.isEnabled).map((flag) => flag.key));
  }

  cargarDe(organizationId: string): void {
    void this.banderas.cargarBanderasDe(organizationId);
  }
}
