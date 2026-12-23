import { Component, inject, input } from '@angular/core';
import { ApiOrganizationMember } from '@core/api';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';

@Component({
  selector: 'app-organization-fila-miembro',
  imports: [AvatarInicialesComponent, ChipEstadoComponent],
  host: { class: 'contents' },
  templateUrl: './organization-fila-miembro.html',
})
export class OrganizationFilaMiembroComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly member = input.required<ApiOrganizationMember>();
  readonly tableta = input(false);
}
