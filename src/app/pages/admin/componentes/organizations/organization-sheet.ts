import { IconComponent } from '@ui/icon';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmLabel } from '@spartan-ng/helm/label';
import { ApiAdminOrganization, ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { CAPABILITIES, AppStore } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { PagerComponent } from '@ui/pager';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { UserSheetComponent } from '@pages/admin/componentes/users/user-sheet';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminCommands } from '@pages/admin/stores/admin-commands';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';

@Component({
  selector: 'app-organization-sheet',
  imports: [
    IconComponent,
    FormsModule,
    HlmBadge,
    HlmButton,
    HlmInput,
    HlmLabel,
    AdminFilaInterruptorComponent,
    AvatarInicialesComponent,
    ChipEstadoComponent,
    NgTemplateOutlet,
    PagerComponent,
    UserSheetComponent,
    SheetPanelComponent,
  ],
  templateUrl: './organization-sheet.html',
})
export class OrganizationSheetComponent {
  readonly store = inject(AdminStore);
  private readonly comandos = inject(AdminCommands);
  readonly banderas = inject(AdminFlagsStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly caps = inject(CAPABILITIES);
  private readonly app = inject(AppStore);
  readonly P = P;

  readonly organization = input.required<ApiAdminOrganization | null>();
  readonly closed = output<void>();
  readonly deleteRequested = output<ApiAdminOrganization>();
  readonly managedUserId = signal<string | null>(null);
  readonly managedUser = computed(() => this.store.users().find((user) => user.id === this.managedUserId()) ?? null);
  readonly previewSize = 5;
  readonly pageSize = 20;
  readonly memberSearch = signal('');
  readonly memberPage = signal(1);
  readonly allMembersOpen = signal(false);

  readonly name = signal('');
  readonly renaming = signal(false);
  readonly query = signal('');
  readonly results = signal<readonly ApiAdminUser[]>([]);
  private queryTimer: ReturnType<typeof setTimeout> | undefined;

  readonly members = computed(() => {
    const org = this.organization();
    return org ? (this.store.membersOf(org.id) ?? []) : [];
  });
  readonly filteredMembers = computed(() => {
    const text = this.memberSearch().trim().toLowerCase();
    const all = [...this.members()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return text ? all.filter((member) => `${member.displayName} ${member.email}`.toLowerCase().includes(text)) : all;
  });
  readonly previewMembers = computed(() => this.filteredMembers().slice(0, this.previewSize));
  readonly pagedMembers = computed(() => {
    const start = (this.memberPage() - 1) * this.pageSize;
    return this.filteredMembers().slice(start, start + this.pageSize);
  });
  readonly pendingMembers = computed(() => {
    const org = this.organization();
    return org ? this.store.pendingMembersOf(org.id) : [];
  });
  readonly roles = computed(() => {
    const org = this.organization();
    return org ? this.store.rolesOf(org.id) : [];
  });
  readonly flags = computed(() => {
    const org = this.organization();
    return org ? (this.banderas.organizationFlagsOf(org.id) ?? []) : [];
  });
  readonly nameChanged = computed(
    () => !!this.name().trim() && this.name().trim() !== (this.organization()?.name ?? ''),
  );

  constructor() {
    effect(() => {
      const org = this.organization();
      untracked(() => {
        this.name.set(org?.name ?? '');
        this.query.set('');
        this.memberSearch.set('');
        this.memberPage.set(1);
        this.allMembersOpen.set(false);
        this.results.set([]);
        if (!org) return;
        void this.store.cargarMiembros(org.id);
        void this.store.cargarRolesDe(org.id);
        void this.banderas.cargarBanderasDe(org.id);
      });
    });
  }

  canOpenUser(userId: string): boolean {
    return this.caps.allows(P.administracion.usuarios.editar) && this.store.users().some((user) => user.id === userId);
  }

  openUser(userId: string): void {
    if (!this.canOpenUser(userId)) return;
    this.allMembersOpen.set(false);
    this.managedUserId.set(userId);
  }

  isActiveStatus(status: string): boolean {
    return status.toLowerCase() === 'active';
  }

  statusLabel(status: string): string {
    const key = status.toLowerCase();
    if (key === 'active') return this.i18n.t('admin.users.state.active');
    if (['inactive', 'suspended', 'disabled'].includes(key)) return this.i18n.t('admin.users.state.inactive');
    return status;
  }

  isMember(user: ApiAdminUser, organizationId: string): boolean {
    return this.store.targetOrganizationId(user) === organizationId;
  }

  onQuery(value: string): void {
    this.query.set(value);
    clearTimeout(this.queryTimer);
    if (!value.trim()) {
      this.results.set([]);
      return;
    }
    this.queryTimer = setTimeout(async () => this.results.set(await this.store.buscarUsuarios(value.trim())), 300);
  }

  add(user: ApiAdminUser, org: ApiAdminOrganization): void {
    this.store.setUserOrganization(user, org.id);
  }

  openRoles(org: ApiAdminOrganization): void {
    void this.store.cargarRoles(1, org.id);
    this.store.tab.set('roles');
    this.closed.emit();
  }

  async rename(org: ApiAdminOrganization): Promise<void> {
    this.renaming.set(true);
    try {
      await this.comandos.renombrarOrganizacion(org.id, this.name().trim());
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      this.app.toast.set(
        reason
          ? this.i18n.t('admin.toast.renameOrganizationFailedReason', { reason })
          : this.i18n.t('admin.toast.renameOrganizationFailed'),
      );
    } finally {
      this.renaming.set(false);
    }
  }
}
