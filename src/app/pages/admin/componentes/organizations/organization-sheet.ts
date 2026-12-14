import { Component, effect, inject, input, output } from '@angular/core';
import { ApiAdminOrganization } from '@core/api';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { OrganizationBanderasComponent } from '@pages/admin/componentes/organization-banderas/organization-banderas';
import { OrganizationEstadoComponent } from '@pages/admin/componentes/organization-estado/organization-estado';
import { OrganizationMiembrosComponent } from '@pages/admin/componentes/organization-miembros/organization-miembros';
import { OrganizationNombreComponent } from '@pages/admin/componentes/organization-nombre/organization-nombre';
import { OrganizationRolesComponent } from '@pages/admin/componentes/organization-roles/organization-roles';
import { OrganizationTodosMiembrosComponent } from '@pages/admin/componentes/organization-todos-miembros/organization-todos-miembros';
import { OrganizationSheetFachada } from './organization-sheet.fachada';

@Component({
  selector: 'app-organization-sheet',
  imports: [
    SheetPanelComponent,
    OrganizationBanderasComponent,
    OrganizationEstadoComponent,
    OrganizationMiembrosComponent,
    OrganizationNombreComponent,
    OrganizationRolesComponent,
    OrganizationTodosMiembrosComponent,
  ],
  providers: [OrganizationSheetFachada],
  templateUrl: './organization-sheet.html',
})
export class OrganizationSheetComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly organization = input.required<ApiAdminOrganization | null>();
  readonly closed = output<void>();
  readonly deleteRequested = output<ApiAdminOrganization>();

  constructor() {
    effect(() => this.f.organization.set(this.organization()));
  }

  abrirRoles(org: ApiAdminOrganization): void {
    this.f.verRoles(org);
    this.closed.emit();
  }
}
