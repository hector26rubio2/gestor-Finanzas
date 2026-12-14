import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { AdminBarraMovilComponent } from '@pages/admin/componentes/panel/admin-barra-movil';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { AdminPieMovilComponent } from '@pages/admin/componentes/panel/admin-pie-movil';
import { OrganizationCrearComponent } from '@pages/admin/componentes/organization-crear/organization-crear';
import { OrganizationsTablaComponent } from '@pages/admin/componentes/organizations-tabla/organizations-tabla';
import { OrganizationSheetComponent } from './organization-sheet';
import { OrganizationsFachada } from './organizations.fachada';

@Component({
  selector: 'app-admin-organizations-tab',
  imports: [
    HlmButton,
    HlmSwitch,
    AdminBarraMovilComponent,
    AdminListaMovilComponent,
    AdminPanelComponent,
    AdminPieMovilComponent,
    ConfirmDialogComponent,
    HojaComponent,
    IconComponent,
    OrganizationCrearComponent,
    OrganizationSheetComponent,
    OrganizationsTablaComponent,
  ],
  providers: [OrganizationsFachada],
  host: { class: 'flex min-w-0 flex-col gap-4' },
  templateUrl: './organizations-tab.html',
})
export class OrganizationsTabComponent {
  readonly f = inject(OrganizationsFachada);
}
