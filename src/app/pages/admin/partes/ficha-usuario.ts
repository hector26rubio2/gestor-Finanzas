import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { IconComponent } from '@ui/icon';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES } from '@core/state';

import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/panel/admin-fila-interruptor';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';
import { RESOURCE_FEATURE } from '@pages/admin/permission-picker/permission-sections';

@Component({
  selector: 'app-ficha-usuario',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'ficha-usuario' },
  imports: [FormsModule, NgTemplateOutlet, HlmBadge, IconComponent, AdminFilaInterruptorComponent, UiSelectComponent],
  template: `
    @if (user(); as u) {
      @if (movil()) {
        <div data-slot="ficha-movil" class="flex min-w-0 flex-col divide-y divide-border">
          @if (caps.allows(P.administracion.usuarios.deshabilitar)) {
            <app-admin-fila-interruptor
              class="py-2"
              [label]="i18n.t('admin.users.drawer.accessTitle')"
              [description]="i18n.t('admin.users.drawer.accessDetail')"
              [checked]="store.isUserActive(u)"
              [changed]="store.isUserActive(u) !== u.isActive"
              (toggled)="store.setUserActive(u, $event)"
            />
          }
          @if (caps.allows(P.administracion.usuarios.organizacion.editar) && store.organizationOptions().length > 1) {
            <section>
              <button
                type="button"
                data-slot="fila-con-valor"
                class="flex min-h-14 w-full items-center gap-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-ring"
                [attr.aria-expanded]="abierta() === 'organizacion'"
                (click)="alternar('organizacion')"
              >
                <span class="min-w-0 flex-1 text-sm font-semibold">{{
                  i18n.t('admin.users.drawer.organizationTitle')
                }}</span>
                <span class="max-w-[50%] truncate text-sm text-muted-foreground">{{ organizationName() }}</span>
                <fin-icon
                  [name]="abierta() === 'organizacion' ? 'chevronDown' : 'next'"
                  class="shrink-0 text-muted-foreground"
                />
              </button>
              @if (abierta() === 'organizacion') {
                <div class="flex flex-col gap-2 pb-3">
                  <fin-select
                    class="w-full min-w-0"
                    [ngModel]="store.targetOrganizationId(u) ?? ''"
                    (ngModelChange)="store.setUserOrganization(u, $event)"
                    [options]="store.organizationOptions()"
                    [ariaLabel]="i18n.t('admin.users.drawer.organizationTitle')"
                  />
                  @if (store.hasPendingMove(u)) {
                    <p class="text-xs text-warning">{{ i18n.t('admin.users.drawer.pendingMove') }}</p>
                  }
                </div>
              }
            </section>
          }
          <section>
            <button
              type="button"
              data-slot="fila-con-valor"
              class="flex min-h-14 w-full items-center gap-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-ring"
              [attr.aria-expanded]="abierta() === 'rol'"
              (click)="alternar('rol')"
            >
              <span class="min-w-0 flex-1 text-sm font-semibold">{{ i18n.t('admin.users.drawer.rolesTitle') }}</span>
              <span class="max-w-[50%] truncate text-sm text-muted-foreground">{{ nombreDelRol(u) }}</span>
              <fin-icon [name]="abierta() === 'rol' ? 'chevronDown' : 'next'" class="shrink-0 text-muted-foreground" />
            </button>
            @if (abierta() === 'rol') {
              <div class="flex flex-col gap-2 pb-3">
                <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.rolesHint') }}</p>
                <ng-container *ngTemplateOutlet="listaDeRoles" />
              </div>
            }
          </section>
          <section>
            <button
              type="button"
              data-slot="fila-con-valor"
              class="flex min-h-14 w-full items-center gap-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-ring"
              [attr.aria-expanded]="abierta() === 'permisos'"
              (click)="alternar('permisos')"
            >
              <span class="min-w-0 flex-1 text-sm font-semibold">{{
                i18n.t('admin.users.drawer.effectiveTitle')
              }}</span>
              <span class="text-sm text-muted-foreground tabular-nums">{{ effective().length }}</span>
              <fin-icon
                [name]="abierta() === 'permisos' ? 'chevronDown' : 'next'"
                class="shrink-0 text-muted-foreground"
              />
            </button>
            @if (abierta() === 'permisos') {
              <div class="flex flex-col gap-2 pb-3">
                <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.effectiveHint') }}</p>
                <ng-container *ngTemplateOutlet="permisosEfectivos" />
              </div>
            }
          </section>
        </div>
      } @else {
        <p data-slot="subtitulo" class="-mt-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {{ u.email }}
        </p>
        <div class="flex min-w-0 flex-col divide-y divide-border">
          @if (caps.allows(P.administracion.usuarios.deshabilitar)) {
            <section data-slot="seccion" class="flex flex-col gap-2 pb-5">
              <app-admin-fila-interruptor
                [label]="i18n.t('admin.users.drawer.accessTitle')"
                [description]="i18n.t('admin.users.drawer.accessDetail')"
                [checked]="store.isUserActive(u)"
                [changed]="store.isUserActive(u) !== u.isActive"
                (toggled)="store.setUserActive(u, $event)"
              />
            </section>
          }
          @if (caps.allows(P.administracion.usuarios.organizacion.editar) && store.organizationOptions().length > 1) {
            <section data-slot="seccion" class="flex flex-col gap-2 py-5">
              <div class="flex flex-col gap-0.5">
                <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.organizationTitle') }}</h3>
                <p class="line-clamp-2 text-xs text-muted-foreground">
                  {{ i18n.t('admin.users.drawer.organizationDetail') }}
                </p>
              </div>
              <div class="min-w-0" [attr.title]="organizationName()">
                <fin-select
                  class="w-full min-w-0"
                  [ngModel]="store.targetOrganizationId(u) ?? ''"
                  (ngModelChange)="store.setUserOrganization(u, $event)"
                  [options]="store.organizationOptions()"
                  [ariaLabel]="i18n.t('admin.users.drawer.organizationTitle')"
                />
              </div>
              @if (store.hasPendingMove(u)) {
                <p class="text-xs text-warning">{{ i18n.t('admin.users.drawer.pendingMove') }}</p>
              }
            </section>
          }
          <section data-slot="seccion" class="flex flex-col gap-2 py-5">
            <div class="flex flex-col gap-0.5">
              <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.rolesTitle') }}</h3>
              <p class="line-clamp-2 text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.rolesHint') }}</p>
            </div>
            <ng-container *ngTemplateOutlet="listaDeRoles" />
          </section>
          <section data-slot="seccion" class="flex flex-col gap-3 pt-5">
            <div class="flex items-start justify-between gap-3">
              <div class="flex min-w-0 flex-col gap-0.5">
                <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.effectiveTitle') }}</h3>
                <p class="line-clamp-2 text-xs text-muted-foreground">
                  {{ i18n.t('admin.users.drawer.effectiveHint') }}
                </p>
              </div>
              <span class="text-sm font-semibold text-muted-foreground tabular-nums">{{ effective().length }}</span>
            </div>
            <ng-container *ngTemplateOutlet="permisosEfectivos" />
          </section>
        </div>
      }
      <ng-template #listaDeRoles>
        <div
          role="radiogroup"
          class="flex min-w-0 flex-col gap-1"
          [attr.aria-label]="i18n.t('admin.users.drawer.rolesTitle')"
        >
          @for (role of roles(); track role.id; let i = $index) {
            <button
              type="button"
              role="radio"
              data-slot="opcion-rol"
              class="flex min-h-11 w-full min-w-0 items-start gap-3 rounded-md border border-transparent px-3 py-2 text-start hover:bg-accent/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              [class.bg-[var(--accent-soft)]]="selectedRoleId(u) === role.id"
              [class.border-primary]="selectedRoleId(u) === role.id"
              [attr.aria-checked]="selectedRoleId(u) === role.id"
              [attr.tabindex]="tabIndexOf(u, role.id, i)"
              [disabled]="!role.isActive || store.hasPendingMove(u)"
              (click)="pickRole(u, role.id)"
              (keydown)="onRoleKey($event, u, i)"
            >
              <span
                aria-hidden="true"
                class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2"
                [class.border-primary]="selectedRoleId(u) === role.id"
                [class.border-muted-foreground]="selectedRoleId(u) !== role.id"
              >
                @if (selectedRoleId(u) === role.id) {
                  <span class="size-2.5 rounded-full bg-primary"></span>
                }
              </span>
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="flex flex-wrap items-center gap-2 text-sm font-medium [overflow-wrap:anywhere]">
                  {{ role.name }}
                  @if (rolesChanged(u) && selectedRoleId(u) === role.id) {
                    <span hlmBadge variant="secondary">{{ i18n.t('admin.common.unsaved') }}</span>
                  }
                </span>
                @if (role.description) {
                  <small class="line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">{{
                    role.description
                  }}</small>
                }
              </span>
            </button>
          }
        </div>
        @if (!roles().length) {
          <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.noRoles') }}</p>
        }
      </ng-template>
      <ng-template #permisosEfectivos>
        <div data-slot="permisos-efectivos" class="flex min-w-0 flex-col gap-4">
          @for (group of effectiveGroups(); track group.name) {
            <div data-slot="permiso-seccion" class="flex min-w-0 flex-col">
              <h4 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {{ labels.resource(group.name) }}
              </h4>
              <ul class="divide-y divide-border">
                @for (permission of group.items; track permission.code) {
                  <li class="flex min-h-11 items-start gap-2 py-2 text-sm" [attr.title]="permission.code">
                    <fin-icon name="check" class="mt-0.5 shrink-0 text-success [--icon-size:14px]" />
                    <span class="min-w-0 [overflow-wrap:anywhere]">{{ permission.description }}</span>
                  </li>
                }
              </ul>
            </div>
          } @empty {
            <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.effectiveEmpty') }}</p>
          }
        </div>
      </ng-template>
    }
  `,
})
export class FichaUsuarioComponent {
  readonly store = inject(AdminStore);
  readonly banderas = inject(AdminFlagsStore);
  readonly permisos = inject(AdminPermissionsStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly caps = inject(CAPABILITIES);
  readonly P = P;

  readonly user = input.required<ApiAdminUser | null>({ alias: 'usuario' });
  readonly movil = input(false);
  readonly abierta = signal<'organizacion' | 'rol' | 'permisos' | null>(null);

  readonly organizationId = computed(() => {
    const user = this.user();
    return user ? (this.store.userOrganizationId(user) ?? null) : null;
  });

  readonly organizationName = computed(() => {
    const id = this.organizationId();
    return this.store.organizationOptions().find((option) => option.value === id)?.label ?? '';
  });

  readonly roles = computed(() => this.store.rolesOf(this.organizationId() ?? undefined));

  readonly effective = computed(() => {
    const user = this.user();
    return user ? this.store.effectivePermissions(user) : [];
  });

  readonly effectiveGroups = computed(() => {
    const granted = new Set(this.effective());
    const organizationId = this.organizationId();
    const flags = organizationId ? this.banderas.organizationFlagsOf(organizationId) : undefined;
    const off = new Set((flags ?? []).filter((flag) => !flag.isEnabled).map((flag) => flag.key));
    return this.permisos
      .groups()
      .filter((group) => !off.has(RESOURCE_FEATURE[group.name] ?? ''))
      .map((group) => ({ name: group.name, items: group.items.filter((item) => granted.has(item.code)) }))
      .filter((group) => group.items.length);
  });

  constructor() {
    effect(() => {
      const organizationId = this.organizationId();
      if (organizationId) {
        void this.store.cargarRolesDe(organizationId);
        void this.banderas.cargarBanderasDe(organizationId);
      }
    });
  }

  alternar(fila: 'organizacion' | 'rol' | 'permisos'): void {
    this.abierta.update((actual) => (actual === fila ? null : fila));
  }

  nombreDelRol(user: ApiAdminUser): string {
    const id = this.selectedRoleId(user);
    return (
      this.roles().find((role) => role.id === id)?.name ?? user.roles[0] ?? this.i18n.t('admin.users.directAccess')
    );
  }

  selectedRoleId(user: ApiAdminUser): string | null {
    return this.store.userRoleIds(user)[0] ?? null;
  }

  pickRole(user: ApiAdminUser, roleId: unknown): void {
    if (typeof roleId === 'string') this.store.setUserRole(user, roleId);
  }

  tabIndexOf(user: ApiAdminUser, roleId: string, index: number): number {
    const selected = this.selectedRoleId(user);
    const hasSelected = this.roles().some((role) => role.id === selected);
    return selected === roleId || (!hasSelected && index === 0) ? 0 : -1;
  }

  onRoleKey(event: KeyboardEvent, user: ApiAdminUser, index: number): void {
    const step = ['ArrowDown', 'ArrowRight'].includes(event.key)
      ? 1
      : ['ArrowUp', 'ArrowLeft'].includes(event.key)
        ? -1
        : 0;
    if (!step) return;
    event.preventDefault();
    const roles = this.roles();
    for (let offset = 1; offset <= roles.length; offset++) {
      const next = roles[(index + step * offset + roles.length * offset) % roles.length];
      if (next.isActive) {
        this.pickRole(user, next.id);
        const buttons = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button');
        buttons?.[roles.indexOf(next)]?.focus();
        return;
      }
    }
  }

  rolesChanged(user: ApiAdminUser): boolean {
    const organizationId = this.organizationId();
    return !!organizationId && this.store.changes().some((c) => c.kind === 'userRoles' && c.userId === user.id);
  }
}
