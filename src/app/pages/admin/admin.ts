import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { CAPABILITIES } from '@core/state';
import { IconComponent } from '@ui/icon/icon';
import { sincronizarConLaUrl } from '@core/routing/url-state';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { ADMIN_TABS, ADMIN_TAB_IDS } from './admin-tabs';
import { AdminStore } from './admin.store';
import { ADMIN_STORE_PROVIDERS } from './admin.providers';
import { AdminSaveBarComponent } from './save-bar/admin-save-bar';
import { AuditTabComponent } from './tabs/audit/audit-tab';
import { ErrorsTabComponent } from './tabs/errors/errors-tab';
import { FlagsTabComponent } from './tabs/flags/flags-tab';
import { OrganizationsTabComponent } from './tabs/organizations/organizations-tab';
import { RolesTabComponent } from './tabs/roles/roles-tab';
import { SummaryTabComponent } from './tabs/summary/summary-tab';
import { UsersTabComponent } from './tabs/users/users-tab';

@Component({
  selector: 'app-admin',
  host: { '(window:beforeunload)': 'warnBeforeUnload($event)' },
  imports: [
    AdminSaveBarComponent,
    AuditTabComponent,
    ConfirmDialogComponent,
    ErrorsTabComponent,
    FlagsTabComponent,
    OrganizationsTabComponent,
    RolesTabComponent,
    SummaryTabComponent,
    UsersTabComponent,
    IconComponent,
  ],
  providers: [ADMIN_STORE_PROVIDERS],
  styleUrl: './admin.css',
  template: `
    <div class="flex w-full min-w-0 flex-col gap-4" data-page="admin">
      <header data-tour="admin-titulo" class="max-[599px]:px-1">
        <h1 class="font-display text-[clamp(1.5rem,2vw,2rem)] font-semibold tracking-tight">
          {{ i18n.t('admin.title') }}
        </h1>
        <p class="mt-1 text-muted-foreground">{{ i18n.t(currentLabel()) }} · {{ i18n.t('admin.subtitle') }}</p>
      </header>
      <nav
        class="no-scrollbar flex snap-x snap-mandatory gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5 max-[599px]:sticky max-[599px]:top-[4rem] max-[599px]:z-[6] max-[599px]:rounded-xl max-[599px]:shadow-sm"
        [attr.aria-label]="i18n.t('admin.title')"
      >
        @for (tab of visibleTabs(); track tab.id) {
          <button
            type="button"
            class="inline-flex min-h-10 shrink-0 snap-start pointer-coarse:min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-muted-foreground transition-all hover:bg-accent hover:text-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground min-[600px]:max-[1199px]:flex-1 min-[600px]:max-[1199px]:justify-center max-[599px]:min-w-[8.5rem] max-[599px]:justify-center max-[599px]:px-3 max-[599px]:text-xs"
            [attr.data-active]="store.tab() === tab.id"
            [attr.aria-current]="store.tab() === tab.id ? 'page' : null"
            (click)="store.tab.set(tab.id)"
          >
            <fin-icon [name]="tab.icon" />
            <span class="max-[599px]:truncate">{{ i18n.t(tab.labelKey) }}</span>
          </button>
        }
      </nav>
      <div class="flex flex-col gap-4">
        @switch (store.tab()) {
          @case ('summary') {
            <app-admin-summary-tab />
          }
          @case ('users') {
            <app-admin-users-tab />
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
      </div>
      <app-admin-save-bar />
    </div>
    <fin-confirm-dialog
      [open]="!!leaving()"
      [title]="i18n.t('admin.leave.title')"
      [description]="i18n.t('admin.leave.detail')"
      [confirmLabel]="i18n.t('admin.leave.confirm')"
      [cancelLabel]="i18n.t('admin.leave.stay')"
      (confirmed)="resolveLeave(true)"
      (dismissed)="resolveLeave(false)"
    />
  `,
})
export class AdminComponent implements OnInit {
  readonly store = inject(AdminStore);
  readonly i18n = inject(I18nService);
  private readonly caps = inject(CAPABILITIES);

  readonly leaving = signal<((allowed: boolean) => void) | null>(null);

  readonly currentLabel = computed(
    () => ADMIN_TABS.find((tab) => tab.id === this.store.tab())?.labelKey ?? 'admin.tabs.summary',
  );
  readonly visibleTabs = computed(() => ADMIN_TABS.filter((tab) => this.caps.allows(tab.capability)));

  constructor() {
    sincronizarConLaUrl('tab', this.store.tab, 'summary', (value) => ADMIN_TAB_IDS.includes(value));
  }

  ngOnInit(): void {
    void this.store.cargar();
  }

  puedeSalir(): boolean | Promise<boolean> {
    if (!this.store.dirty()) return true;
    return new Promise<boolean>((resolve) => this.leaving.set(resolve));
  }

  resolveLeave(allowed: boolean): void {
    const resolve = this.leaving();
    if (!resolve) return;
    this.leaving.set(null);
    resolve(allowed);
  }

  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.store.dirty()) event.preventDefault();
  }
}
