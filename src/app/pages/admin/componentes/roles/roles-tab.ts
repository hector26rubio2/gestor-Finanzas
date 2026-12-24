import { Component, computed, inject, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { Pantalla } from '@ui/pantalla';
import { AdminListaMovilComponent } from '@pages/admin/componentes/panel/admin-lista-movil';
import { AdminPanelComponent } from '@pages/admin/componentes/panel/admin-panel';
import { AdminPieMovilComponent } from '@pages/admin/componentes/panel/admin-pie-movil';
import { RolesTablaComponent } from '@pages/admin/componentes/roles-tabla/roles-tabla';
import { PermissionCatalogComponent } from './permission-catalog';
import { RoleSheetComponent } from './role-sheet';
import { RevisionDeRolComponent } from './revision-de-rol';
import { RolesFachada } from './roles.fachada';

@Component({
  selector: 'app-admin-roles-tab',
  imports: [
    AdminListaMovilComponent,
    AdminPanelComponent,
    AdminPieMovilComponent,
    ConfirmDialogComponent,
    HlmButton,
    IconComponent,
    PagerComponent,
    PermissionCatalogComponent,
    RoleSheetComponent,
    RevisionDeRolComponent,
    RolesTablaComponent,
  ],
  providers: [RolesFachada],
  host: { class: 'flex min-w-0 flex-col gap-4 expandido:min-h-0 expandido:flex-1' },
  templateUrl: './roles-tab.html',
  styles: `
    button[data-tour='admin-roles-crear'],
    button[data-slot='crear-rol'] {
      transition-property: box-shadow, transform;
    }
    button[data-tour='admin-roles-crear']:disabled,
    button[data-slot='crear-rol']:disabled {
      opacity: 1;
      background: var(--bg);
      color: var(--text);
      border-color: var(--border);
    }
  `,
})
export class RolesTabComponent {
  readonly f = inject(RolesFachada);
  private readonly catalogo = viewChild(PermissionCatalogComponent);
  readonly catalogoAbierto = computed(() => this.catalogo()?.expandido() ?? false);
  private readonly pantalla = inject(Pantalla);
  readonly editarEnLinea = computed(
    () => ['escritorio', 'ultra'].includes(this.pantalla.dispositivo()) && !!this.f.editing() && !this.f.creating(),
  );
}
