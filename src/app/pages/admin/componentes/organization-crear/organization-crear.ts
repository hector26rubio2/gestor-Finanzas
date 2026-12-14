import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { IconComponent } from '@ui/icon';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { UiSelectComponent } from '@ui/select';
import { OrganizationsFachada } from '@pages/admin/componentes/organizations/organizations.fachada';

@Component({
  selector: 'app-admin-organization-crear',
  imports: [FormsModule, HlmButton, HlmInput, HlmLabel, IconComponent, SheetPanelComponent, UiSelectComponent],
  host: { class: 'contents' },
  templateUrl: './organization-crear.html',
})
export class OrganizationCrearComponent {
  readonly f = inject(OrganizationsFachada);
}
