import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { UiSelectComponent } from '@ui/select';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { AdminPieMovilComponent } from '@pages/admin/componentes/panel/admin-pie-movil';
import { RolesTablaComponent } from '@pages/admin/componentes/roles-tabla/roles-tabla';
import { PermissionCatalogComponent } from './permission-catalog';
import { RoleSheetComponent } from './role-sheet';
import { RolesFachada } from './roles.fachada';

@Component({
  selector: 'app-admin-roles-tab',
  imports: [
    AdminBarraMovilComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    AdminPieMovilComponent,
    ConfirmDialogComponent,
    FormsModule,
    HlmButton,
    HojaComponent,
    IconComponent,
    PagerComponent,
    PermissionCatalogComponent,
    RoleSheetComponent,
    RolesTablaComponent,
    UiSelectComponent,
  ],
  providers: [RolesFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './roles-tab.html',
})
export class RolesTabComponent {
  readonly f = inject(RolesFachada);
}
