import { Component, inject, input, output } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-estado',
  imports: [HlmButton, AdminFilaInterruptorComponent, IconComponent],
  host: { 'data-slot': 'estado', class: 'flex flex-col gap-2 py-5' },
  templateUrl: './organization-estado.html',
})
export class OrganizationEstadoComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
  readonly deleteRequested = output<ApiAdminOrganization>();
}
