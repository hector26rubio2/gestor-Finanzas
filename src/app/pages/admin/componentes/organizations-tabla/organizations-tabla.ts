import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, inject, input } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { DataTableComponent, FinTableCellDirective } from '@ui/data-table';
import { IconComponent } from '@ui/icon';
import { AdminGridComponent } from '@pages/admin/componentes/panel/admin-grid';
import { OrganizationsFachada } from '@pages/admin/componentes/organizations/organizations.fachada';

@Component({
  selector: 'app-admin-organizations-tabla',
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
  host: {
    class: 'contents',
    '[attr.data-ultrawide]': "ultrawide() ? '' : null",
  },
  styles: [':host([data-ultrawide]) app-admin-grid { height: auto; flex: 1 1 0; }'],
  templateUrl: './organizations-tabla.html',
})
export class OrganizationsTablaComponent {
  readonly f = inject(OrganizationsFachada);
  readonly ultrawide = input(false);
}
