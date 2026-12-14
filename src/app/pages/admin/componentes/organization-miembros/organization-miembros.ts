import { Component, inject, input } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { OrganizationFilaMiembroComponent } from '@pages/admin/componentes/organization-fila-miembro/organization-fila-miembro';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-miembros',
  imports: [FormsModule, HlmBadge, HlmButton, HlmInput, HlmLabel, OrganizationFilaMiembroComponent],
  host: { 'data-slot': 'miembros', class: 'flex min-w-0 flex-col gap-3 py-5' },
  templateUrl: './organization-miembros.html',
})
export class OrganizationMiembrosComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly org = input.required<ApiAdminOrganization>();
}
