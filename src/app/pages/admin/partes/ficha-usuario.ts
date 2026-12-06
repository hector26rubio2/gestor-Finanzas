import { Component, computed, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
import { IconComponent } from '@ui/icon';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { CAPABILITIES } from '@core/state';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { OptionRowComponent } from '@ui/option-row';
import { UiSelectComponent } from '@ui/select';
import { AdminLabels } from '@pages/admin/admin-labels';
import { AdminStore } from '@pages/admin/admin.store';
import { AdminFlagsStore } from '@pages/admin/stores/admin-flags.store';
import { AdminPermissionsStore } from '@pages/admin/stores/admin-permissions.store';
import { RESOURCE_FEATURE } from '@pages/admin/permission-picker/permission-sections';

export type SeccionDeFicha = 'datos' | 'rol' | 'permisos';

@Component({
  selector: 'app-ficha-usuario',
  imports: [
    FormsModule,
    HlmBadge,
    HlmRadioGroupImports,
    IconComponent,
    AvatarInicialesComponent,
    ChipEstadoComponent,
    OptionRowComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'ficha-usuario' },
  template: `
    @if (usuario(); as u) {
      @if (cabecera()) {
        <header class="flex items-center gap-3" data-slot="ficha-cabecera">
          <fin-avatar [nombre]="u.displayName" tamano="lg" />
          <div class="flex min-w-0 flex-1 flex-col">
            <b class="truncate text-base">{{ u.displayName }}</b>
            <small class="truncate text-sm text-muted-foreground">{{ u.email }}</small>
          </div>
          <fin-chip-estado [tono]="store.isUserActive(u) ? 'exito' : 'neutro'">
            {{ i18n.t(store.isUserActive(u) ? 'admin.users.state.active' : 'admin.users.state.inactive') }}
          </fin-chip-estado>
        </header>
      }
      @if (ver('datos')) {
        <section class="flex flex-col gap-3" data-slot="ficha-datos">
          <dl class="grid grid-cols-2 gap-3 text-sm">
            <div class="min-w-0">
              <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.users.column.roles') }}</dt>
              <dd class="truncate font-medium">{{ u.roles[0] || i18n.t('admin.users.directAccess') }}</dd>
            </div>
            <div class="min-w-0">
              <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.users.column.lastAccess') }}</dt>
              <dd class="truncate font-medium">
                {{ u.lastSeenAt ? labels.dateTime(u.lastSeenAt) : i18n.t('admin.users.noAccess') }}
              </dd>
            </div>
            <div class="col-span-2 min-w-0">
              <dt class="text-xs text-muted-foreground">{{ i18n.t('admin.roles.drawer.organizationLabel') }}</dt>
              <dd class="truncate font-medium">{{ nombreDeOrganizacion(u) }}</dd>
            </div>
          </dl>
          @if (caps.allows(P.administracion.usuarios.deshabilitar)) {
            <fin-option-row
              [label]="i18n.t('admin.users.drawer.accessTitle')"
              [description]="i18n.t('admin.users.drawer.accessDetail')"
              [checked]="store.isUserActive(u)"
              [changed]="store.isUserActive(u) !== u.isActive"
              (toggled)="store.setUserActive(u, $event)"
            />
          }
          @if (caps.allows(P.administracion.usuarios.organizacion.editar) && store.organizationOptions().length > 1) {
            <section class="flex flex-col gap-2 rounded-lg border border-border p-3">
              <div>
                <b class="text-sm">{{ i18n.t('admin.users.drawer.organizationTitle') }}</b>
                <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.organizationDetail') }}</p>
              </div>
              <fin-select
                [ngModel]="store.targetOrganizationId(u) ?? ''"
                (ngModelChange)="store.setUserOrganization(u, $event)"
                [options]="store.organizationOptions()"
                [ariaLabel]="i18n.t('admin.users.drawer.organizationTitle')"
              />
              @if (store.hasPendingMove(u)) {
                <p class="text-xs text-warning">{{ i18n.t('admin.users.drawer.pendingMove') }}</p>
              }
            </section>
          }
        </section>
      }
      @if (ver('rol')) {
        <section class="flex flex-col gap-1" data-slot="ficha-rol">
          <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.rolesTitle') }}</h3>
          <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.rolesHint') }}</p>
          <hlm-radio-group
            class="gap-1"
            [name]="'role-' + u.id"
            [value]="selectedRoleId(u)"
            [disabled]="store.hasPendingMove(u)"
            (valueChange)="pickRole(u, $event)"
          >
            @for (role of roles(); track role.id) {
              <label
                class="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-accent/60"
                [class.opacity-60]="!role.isActive"
              >
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="flex items-center gap-2 text-sm font-medium">
                    {{ role.name }}
                    @if (rolesChanged(u) && selectedRoleId(u) === role.id) {
                      <span hlmBadge variant="secondary">{{ i18n.t('admin.common.unsaved') }}</span>
                    }
                  </span>
                  @if (role.description) {
                    <small class="truncate text-xs text-muted-foreground">{{ role.description }}</small>
                  }
                </span>
                <hlm-radio [value]="role.id" [disabled]="!role.isActive" [attr.aria-label]="role.name">
                  <hlm-radio-indicator indicator />
                </hlm-radio>
              </label>
            }
          </hlm-radio-group>
          @if (!roles().length) {
            <p class="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              {{ i18n.t('admin.users.drawer.noRoles') }}
            </p>
          }
        </section>
      }
      @if (ver('permisos')) {
        <section class="flex flex-col gap-2" data-slot="ficha-permisos">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.effectiveTitle') }}</h3>
              <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.effectiveHint') }}</p>
            </div>
            <span hlmBadge variant="secondary">{{ effective().length }}</span>
          </div>
          @for (group of effectiveGroups(); track group.name) {
            <div class="flex flex-col gap-1.5 rounded-lg border border-border p-3">
              <b class="text-xs uppercase tracking-wide text-muted-foreground">{{ labels.resource(group.name) }}</b>
              <div class="flex flex-wrap gap-1.5">
                @for (permission of group.items; track permission.code) {
                  <span
                    hlmBadge
                    variant="outline"
                    class="max-w-full whitespace-normal [overflow-wrap:anywhere]"
                    [attr.title]="permission.code"
                  >
                    <fin-icon name="check" class="[--icon-size:12px]" />{{ permission.description }}
                  </span>
                }
              </div>
            </div>
          } @empty {
            <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.effectiveEmpty') }}</p>
          }
        </section>
      }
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

  readonly usuario = input.required<ApiAdminUser | null>();
  readonly secciones = input<readonly SeccionDeFicha[]>(['datos', 'rol', 'permisos']);
  readonly cabecera = input(false);

  readonly organizationId = computed(() => {
    const user = this.usuario();
    return user ? (this.store.userOrganizationId(user) ?? null) : null;
  });

  readonly roles = computed(() => this.store.rolesOf(this.organizationId() ?? undefined));

  readonly effective = computed(() => {
    const user = this.usuario();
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

  ver(seccion: SeccionDeFicha): boolean {
    return this.secciones().includes(seccion);
  }

  nombreDeOrganizacion(user: ApiAdminUser): string {
    const id = this.store.targetOrganizationId(user);
    return this.store.organizations().find((org) => org.id === id)?.name ?? '—';
  }

  selectedRoleId(user: ApiAdminUser): string | null {
    return this.store.userRoleIds(user)[0] ?? null;
  }

  pickRole(user: ApiAdminUser, roleId: unknown): void {
    if (typeof roleId === 'string') this.store.setUserRole(user, roleId);
  }

  rolesChanged(user: ApiAdminUser): boolean {
    const organizationId = this.organizationId();
    return !!organizationId && this.store.changes().some((c) => c.kind === 'userRoles' && c.userId === user.id);
  }
}
