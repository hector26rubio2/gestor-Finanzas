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
import { P } from '@core/session';
import { CAPABILITIES, AppStore } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { PagerComponent } from '@ui/pager';
import { SheetPanelComponent } from '@ui/sheet-panel';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminFilaInterruptorComponent } from '@pages/admin/panel/admin-fila-interruptor';
import { UserSheetComponent } from '@pages/admin/tabs/users/user-sheet';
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
  template: `
    <fin-sheet-panel
      [open]="!!organization()"
      [title]="organization()?.name ?? ''"
      [subtitle]="organization() ? organization()!.slug + ' · ' + organization()!.baseCurrency : ''"
      (closed)="closed.emit()"
    >
      @if (organization(); as org) {
        <div class="flex min-w-0 flex-col divide-y divide-border">
          @if (caps.allows(P.administracion.organizaciones.editar)) {
            <section data-slot="seccion" class="flex flex-col gap-2 pb-5">
              <label hlmLabel class="flex flex-col items-start gap-1.5">
                {{ i18n.t('admin.organizations.drawer.nameLabel') }}
                <input hlmInput class="min-h-11 w-full" [ngModel]="name()" (ngModelChange)="name.set($event)" />
              </label>
              <button
                hlmBtn
                variant="outline"
                class="min-h-11 w-full min-[600px]:w-auto min-[600px]:self-start"
                [disabled]="!nameChanged() || renaming()"
                (click)="rename(org)"
              >
                <fin-icon name="check" /> {{ i18n.t('admin.organizations.saveName') }}
              </button>
            </section>
            <section data-slot="estado" class="flex flex-col gap-2 py-5">
              <app-admin-fila-interruptor
                [label]="i18n.t('admin.organizations.column.active')"
                [checked]="store.isOrganizationActive(org)"
                [disabled]="store.isDefaultOrganization(org)"
                (toggled)="store.setOrganizationActive(org, $event)"
              />
              @if (!store.isDefaultOrganization(org) && store.isOrganizationActive(org)) {
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11"
                  (click)="store.setDefaultOrganization(org)"
                >
                  {{ i18n.t('admin.organizations.makeDefault') }}
                </button>
              }
              @if (!org.isActive && !org.isDefault) {
                <button
                  hlmBtn
                  variant="outline"
                  type="button"
                  class="min-h-11 border-destructive text-destructive"
                  (click)="deleteRequested.emit(org)"
                >
                  <fin-icon name="trash" /> {{ i18n.t('admin.organizations.delete.action', { name: org.name }) }}
                </button>
              }
            </section>
          }

          <section data-slot="miembros" class="flex min-w-0 flex-col gap-3 py-5">
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 flex-col gap-0.5">
                <h3 class="text-sm font-semibold">{{ i18n.t('admin.organizations.members.title') }}</h3>
                <p class="line-clamp-2 text-xs text-muted-foreground">
                  {{ i18n.t('admin.organizations.members.hint') }}
                </p>
              </div>
              <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ members().length }}</span>
            </div>
            <input
              hlmInput
              type="search"
              class="min-h-11 w-full"
              [placeholder]="i18n.t('admin.organizations.members.search')"
              [attr.aria-label]="i18n.t('admin.organizations.members.search')"
              [ngModel]="memberSearch()"
              (ngModelChange)="memberSearch.set($event)"
            />
            <ul data-slot="lista-miembros" class="divide-y divide-border">
              @for (member of previewMembers(); track member.membershipId) {
                <li>
                  <ng-container [ngTemplateOutlet]="memberRow" [ngTemplateOutletContext]="{ $implicit: member }" />
                </li>
              } @empty {
                <li class="py-4 text-center text-sm text-muted-foreground">
                  {{
                    i18n.t(
                      members().length ? 'admin.organizations.members.noResults' : 'admin.organizations.members.empty'
                    )
                  }}
                </li>
              }
              @for (userId of pendingMembers(); track userId) {
                <li class="flex min-h-11 items-center justify-between gap-3 py-2">
                  <b class="min-w-0 text-sm [overflow-wrap:anywhere]">{{ store.userName(userId) }}</b>
                  <span hlmBadge variant="secondary">{{ i18n.t('admin.organizations.members.pending') }}</span>
                </li>
              }
            </ul>
            @if (filteredMembers().length > previewSize) {
              <button
                hlmBtn
                variant="outline"
                type="button"
                data-slot="ver-todos"
                class="min-h-11"
                (click)="allMembersOpen.set(true)"
              >
                {{ i18n.t('admin.organizations.members.viewAll', { count: members().length }) }}
              </button>
            }
            @if (caps.allows(P.administracion.usuarios.organizacion.editar)) {
              <label hlmLabel class="flex flex-col items-start gap-1.5">
                {{ i18n.t('admin.organizations.members.add') }}
                <input
                  hlmInput
                  class="min-h-11 w-full"
                  [ngModel]="query()"
                  (ngModelChange)="onQuery($event)"
                  [placeholder]="i18n.t('admin.users.searchPlaceholder')"
                />
              </label>
              @if (results().length) {
                <ul class="divide-y divide-border">
                  @for (user of results(); track user.id) {
                    <li class="flex min-h-11 items-center justify-between gap-3 py-2">
                      <span class="flex min-w-0 flex-col">
                        <b class="text-sm [overflow-wrap:anywhere]">{{ user.displayName }}</b>
                        <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">{{ user.email }}</small>
                      </span>
                      <button
                        hlmBtn
                        variant="outline"
                        size="sm"
                        class="min-h-11 shrink-0"
                        [disabled]="isMember(user, org.id)"
                        (click)="add(user, org)"
                      >
                        {{
                          i18n.t(
                            isMember(user, org.id)
                              ? 'admin.organizations.members.already'
                              : 'admin.organizations.members.addAction'
                          )
                        }}
                      </button>
                    </li>
                  }
                </ul>
              }
            }
          </section>

          <section data-slot="seccion" class="flex min-w-0 flex-col gap-2 py-5">
            <div class="flex flex-col gap-0.5">
              <h3 class="text-sm font-semibold">{{ i18n.t('admin.organizations.roles.title') }}</h3>
              <p class="line-clamp-2 text-xs text-muted-foreground">{{ i18n.t('admin.organizations.roles.hint') }}</p>
            </div>
            <ul class="divide-y divide-border">
              @for (role of roles(); track role.id) {
                <li>
                  <button
                    type="button"
                    data-slot="fila-rol"
                    class="flex min-h-11 w-full min-w-0 items-center gap-3 py-2 text-start hover:bg-accent/50"
                    (click)="openRoles(org)"
                  >
                    <span class="flex min-w-0 flex-1 flex-col">
                      <span class="text-sm font-medium [overflow-wrap:anywhere]">{{ role.name }}</span>
                      <small class="text-xs text-muted-foreground">{{
                        i18n.t('admin.common.permissionsCount', { count: role.permissions.length })
                      }}</small>
                    </span>
                    <fin-icon name="next" class="shrink-0 text-muted-foreground" />
                  </button>
                </li>
              }
            </ul>
            <button hlmBtn variant="outline" type="button" class="min-h-11" (click)="openRoles(org)">
              {{ i18n.t('admin.organizations.roles.manage') }}
            </button>
          </section>

          @if (caps.allows(P.administracion.banderas.listar)) {
            <section data-slot="seccion" class="flex min-w-0 flex-col gap-2 pt-5">
              <div class="flex flex-col gap-0.5">
                <h3 class="text-sm font-semibold">{{ i18n.t('admin.organizations.flags.title') }}</h3>
                <p class="line-clamp-2 text-xs text-muted-foreground">{{ i18n.t('admin.organizations.flags.hint') }}</p>
              </div>
              @for (flag of flags(); track flag.key) {
                <app-admin-fila-interruptor
                  [label]="labels.feature(flag.key)"
                  [description]="flag.key + ' · ' + i18n.t('admin.organizations.flags.source.' + flag.source)"
                  [checked]="banderas.flagValue(flag.key, org.id, null)"
                  [changed]="banderas.flagChanged(flag.key, org.id, null)"
                  [disabled]="!caps.allows(P.administracion.banderas.editar)"
                  (toggled)="banderas.setFlag(flag.key, org.id, null, $event)"
                />
              }
            </section>
          }
        </div>
      }
    </fin-sheet-panel>

    <fin-sheet-panel
      [open]="allMembersOpen() && !!organization()"
      [title]="i18n.t('admin.organizations.members.title')"
      [subtitle]="organization()?.name ?? ''"
      (closed)="allMembersOpen.set(false)"
    >
      <input
        hlmInput
        type="search"
        class="min-h-11 w-full"
        [placeholder]="i18n.t('admin.organizations.members.search')"
        [attr.aria-label]="i18n.t('admin.organizations.members.search')"
        [ngModel]="memberSearch()"
        (ngModelChange)="memberSearch.set($event)"
      />
      <ul data-slot="lista-todos-miembros" class="divide-y divide-border">
        @for (member of pagedMembers(); track member.membershipId) {
          <li>
            <ng-container [ngTemplateOutlet]="memberRow" [ngTemplateOutletContext]="{ $implicit: member }" />
          </li>
        } @empty {
          <li class="py-4 text-center text-sm text-muted-foreground">
            {{ i18n.t('admin.organizations.members.noResults') }}
          </li>
        }
      </ul>
      @if (filteredMembers().length > pageSize) {
        <fin-pager
          [compactoEnMovil]="true"
          [page]="memberPage()"
          [size]="pageSize"
          [total]="filteredMembers().length"
          [summary]="i18n.t('admin.organizations.memberCount', { count: filteredMembers().length })"
          (pageChange)="memberPage.set($event)"
        />
      }
    </fin-sheet-panel>

    <app-user-sheet [user]="managedUser()" (closed)="managedUserId.set(null)" />

    <ng-template #memberRow let-member>
      <button
        type="button"
        data-slot="fila-miembro"
        class="flex min-h-11 w-full min-w-0 items-center gap-3 py-2 text-start enabled:hover:bg-accent/50 disabled:cursor-default"
        [disabled]="!canOpenUser(member.userId)"
        (click)="openUser(member.userId)"
      >
        <fin-avatar [nombre]="member.displayName" tamano="sm" />
        <span class="flex min-w-0 flex-1 flex-col">
          <b class="text-sm [overflow-wrap:anywhere]">{{ member.displayName }}</b>
          <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {{ member.email }} · {{ member.roles.join(', ') || i18n.t('admin.users.directAccess') }}
          </small>
        </span>
        <fin-chip-estado [tono]="isActiveStatus(member.status) ? 'exito' : 'neutro'">{{
          statusLabel(member.status)
        }}</fin-chip-estado>
      </button>
    </ng-template>
  `,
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
