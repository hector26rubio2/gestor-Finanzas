import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { RolesFachada } from '@pages/admin/componentes/roles/roles.fachada';

@Component({
  selector: 'app-admin-roles-tabla',
  imports: [
    HlmTooltip,
    HlmBadge,
    HlmButton,
    HlmSwitch,
    AdminGridComponent,
    DataTableComponent,
    FinTableCellDirective,
    IconComponent,
  ],
  host: { class: 'contents' },
  templateUrl: './roles-tabla.html',
})
export class RolesTablaComponent {
  readonly f = inject(RolesFachada);
  protected readonly pantalla = inject(Pantalla);
}
