import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmInput } from '@spartan-ng/helm/input';
import { PagerComponent } from '@ui/pager';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { OrganizationFilaMiembroComponent } from '@pages/admin/componentes/organization-fila-miembro/organization-fila-miembro';
import { OrganizationSheetFachada } from '@pages/admin/componentes/organizations/organization-sheet.fachada';
import { UserSheetComponent } from '@pages/admin/componentes/users/user-sheet';

@Component({
  selector: 'app-organization-todos-miembros',
  imports: [
    FormsModule,
    HlmInput,
    PagerComponent,
    SheetPanelComponent,
    OrganizationFilaMiembroComponent,
    UserSheetComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './organization-todos-miembros.html',
})
export class OrganizationTodosMiembrosComponent {
  readonly f = inject(OrganizationSheetFachada);
}
