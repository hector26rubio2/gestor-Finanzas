import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { Component, computed, effect, inject, input, linkedSignal, output } from '@angular/core';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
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
    HlmTooltip,
    SheetPanelComponent,
    HlmButton,
    HlmTabsImports,
    HlmSheetImports,
    IconComponent,
    OrganizationBanderasComponent,
    OrganizationEstadoComponent,
    OrganizationMiembrosComponent,
    OrganizationNombreComponent,
    OrganizationRolesComponent,
    OrganizationTodosMiembrosComponent,
  ],
  host: { class: 'contents' },
  providers: [OrganizationSheetFachada],
  templateUrl: './organization-sheet.html',
})
export class OrganizationSheetComponent {
  readonly f = inject(OrganizationSheetFachada);
  readonly organization = input.required<ApiAdminOrganization | null>();
  readonly inline = input(false);
  readonly tableta = input(false);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontalTableta = computed(() => this.pantalla.orientacion() === 'horizontal');
  protected readonly seccionTableta = linkedSignal<string | undefined, string>({
    source: computed(() => this.organization()?.id),
    computation: () => 'miembros',
  });
  protected readonly detalleTableta = linkedSignal<string | undefined, string>({
    source: computed(() => this.organization()?.id),
    computation: () => 'general',
  });
  protected readonly pestana = linkedSignal<string | undefined, string>({
    source: computed(() => this.organization()?.id),
    computation: () => 'roles',
  });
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
