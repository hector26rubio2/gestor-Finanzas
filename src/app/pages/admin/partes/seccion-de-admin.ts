import { Component, inject } from '@angular/core';
import { AdminStore } from '@pages/admin/admin.store';
import { AuditTabComponent } from '@pages/admin/tabs/audit/audit-tab';
import { ErrorsTabComponent } from '@pages/admin/tabs/errors/errors-tab';
import { FlagsTabComponent } from '@pages/admin/tabs/flags/flags-tab';
import { OrganizationsTabComponent } from '@pages/admin/tabs/organizations/organizations-tab';
import { RolesTabComponent } from '@pages/admin/tabs/roles/roles-tab';
import { SummaryTabComponent } from '@pages/admin/tabs/summary/summary-tab';

@Component({
  selector: 'app-seccion-de-admin',
  imports: [
    AuditTabComponent,
    ErrorsTabComponent,
    FlagsTabComponent,
    OrganizationsTabComponent,
    RolesTabComponent,
    SummaryTabComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'seccion-de-admin' },
  template: `
    @switch (store.tab()) {
      @case ('summary') {
        <app-admin-summary-tab />
      }
      @case ('roles') {
        <app-admin-roles-tab />
      }
      @case ('organizations') {
        <app-admin-organizations-tab />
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
  protected readonly store = inject(AdminStore);
}
