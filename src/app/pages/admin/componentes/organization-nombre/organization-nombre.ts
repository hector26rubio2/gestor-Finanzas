import { Component, inject, input } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { IconComponent } from '@ui/icon';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-nombre',
  imports: [FormsModule, HlmButton, HlmInput, HlmLabel, IconComponent],
  host: { 'data-slot': 'seccion', class: 'flex flex-col gap-2 pb-5' },
  templateUrl: './organization-nombre.html',
})
export class OrganizationNombreComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
}
