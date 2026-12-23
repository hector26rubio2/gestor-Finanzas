import { Component, inject, input } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

import { HeredarBanderaComponent } from '@pages/admin/componentes/flags/heredar-bandera';

@Component({
  selector: 'app-organization-banderas',
  imports: [HeredarBanderaComponent, AdminFilaInterruptorComponent],
  host: {
    'data-slot': 'seccion',
    class: 'flex min-w-0 flex-col gap-2',
    '[class]': "acotado() ? 'min-h-0 flex-1 py-3' : 'pt-5'",
  },
  templateUrl: './organization-banderas.html',
})
export class OrganizationBanderasComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
  readonly acotado = input(false);
}
