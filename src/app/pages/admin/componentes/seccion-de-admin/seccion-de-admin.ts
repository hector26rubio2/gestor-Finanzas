import { Component, inject, input } from '@angular/core';
import { AuditTabComponent } from '@pages/admin/componentes/audit/audit-tab';
import { ErrorsTabComponent } from '@pages/admin/componentes/errors/errors-tab';
import { FlagsTabComponent } from '@pages/admin/componentes/flags/flags-tab';
import { OrganizationsTabComponent } from '@pages/admin/componentes/organizations/organizations-tab';
import { RolesTabComponent } from '@pages/admin/componentes/roles/roles-tab';
import { SummaryTabComponent } from '@pages/admin/componentes/summary/summary-tab';
import { AdminOverviewComponent } from '@pages/admin/componentes/overview/admin-overview';
import { InvitationsTabComponent } from '../invitations/invitations-tab';
import { AdminFachada } from '../../admin.fachada';

@Component({
  selector: 'app-seccion-de-admin',
  imports: [
    AuditTabComponent,
    ErrorsTabComponent,
    FlagsTabComponent,
    OrganizationsTabComponent,
    RolesTabComponent,
    SummaryTabComponent,
    AdminOverviewComponent,
    InvitationsTabComponent,
  ],
  host: {
    class: 'flex min-w-0 flex-col gap-4',
    'data-slot': 'seccion-de-admin',
    '[class.h-full]': 'ultrawide()',
    '[class.min-h-0]': 'ultrawide()',
  },
  template: `
    @switch (fachada.tab()) {
      @case ('summary') {
        @if (!movil() && !ultrawide() && !tableta()) {
          <app-admin-overview />
        }
        <app-admin-summary-tab [ultrawide]="ultrawide()" [compacto]="compacto()" [tableta]="tableta()" />
      }
      @case ('invitations') {
        <app-admin-invitations-tab />
      }
      @case ('roles') {
        <app-admin-roles-tab />
      }
      @case ('organizations') {
        <app-admin-organizations-tab [ultrawide]="ultrawide()" [tableta]="tableta()" />
      }
      @case ('flags') {
        <app-admin-flags-tab />
      }
      @case ('audit') {
        <app-admin-audit-tab />
      }
      @case ('errors') {
        <app-admin-errors-tab />
      }
    }
  `,
})
export class SeccionDeAdminComponent {
  protected readonly fachada = inject(AdminFachada);
  readonly movil = input(false);
  readonly tableta = input(false);
  readonly ultrawide = input(false);
  readonly compacto = input(false);
}
