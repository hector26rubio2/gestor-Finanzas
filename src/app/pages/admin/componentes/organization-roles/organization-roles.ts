import { Component, inject, input, output } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-roles',
  imports: [HlmButton, IconComponent],
  host: { 'data-slot': 'seccion', class: 'flex min-w-0 flex-col gap-2 py-5' },
  templateUrl: './organization-roles.html',
})
export class OrganizationRolesComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
  readonly abrir = output<void>();
}
