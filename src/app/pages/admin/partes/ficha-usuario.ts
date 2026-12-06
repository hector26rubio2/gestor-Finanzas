import { Component, computed, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmRadioGroupImports } from '@spartan-ng/helm/radio-group';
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

@Component({
  selector: 'app-ficha-usuario',
  imports: [
    FormsModule,
    HlmBadge,
    HlmRadioGroupImports,
    AvatarInicialesComponent,
    ChipEstadoComponent,
    OptionRowComponent,
    UiSelectComponent,
  ],
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'ficha-usuario' },
  template: `
    @if (usuario(); as u) {
      <header class="flex min-w-0 items-center gap-3" data-slot="ficha-cabecera">
        <fin-avatar [nombre]="u.displayName" tamano="lg" />
        <div class="flex min-w-0 flex-1 flex-col">
          <b class="truncate text-base" [attr.title]="u.displayName">{{ u.displayName }}</b>
          <small class="truncate text-sm text-muted-foreground" [attr.title]="u.email">{{ u.email }}</small>
          <small class="truncate text-xs text-muted-foreground" data-slot="ficha-ultimo-acceso">
            {{ i18n.t('admin.users.column.lastAccess') }}:
            {{ u.lastSeenAt ? labels.dateTime(u.lastSeenAt) : i18n.t('admin.users.noAccess') }}
          </small>
        </div>
        <fin-chip-estado class="shrink-0" [tono]="store.isUserActive(u) ? 'exito' : 'neutro'">
          {{ i18n.t(store.isUserActive(u) ? 'admin.users.state.active' : 'admin.users.state.inactive') }}
        </fin-chip-estado>
      </header>
      @if (caps.allows(P.administracion.usuarios.deshabilitar)) {
        <fin-option-row
          class="rounded-xl border border-border"
          data-slot="ficha-acceso"
          [label]="i18n.t('admin.users.drawer.accessTitle')"
          [description]="i18n.t('admin.users.drawer.accessDetail')"
          [checked]="store.isUserActive(u)"
          [changed]="store.isUserActive(u) !== u.isActive"
          (toggled)="store.setUserActive(u, $event)"
        />
      }
      <section class="flex min-w-0 flex-col gap-1.5" data-slot="ficha-organizacion">
        <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.organizationTitle') }}</h3>
        @if (puedeMover()) {
          <fin-select
            class="min-w-0 [&_hlm-select-value]:block! [&_hlm-select-value]:min-w-0 [&_hlm-select-value]:truncate! [&_hlm-select-value]:text-start"
            [ngModel]="store.targetOrganizationId(u) ?? ''"
            (ngModelChange)="store.setUserOrganization(u, $event)"
            [options]="store.organizationOptions()"
            [ariaLabel]="i18n.t('admin.users.drawer.organizationTitle')"
          />
          @if (store.hasPendingMove(u)) {
            <p class="text-xs text-warning">{{ i18n.t('admin.users.drawer.pendingMove') }}</p>
          }
        } @else {
          <p
            class="truncate rounded-xl border border-border px-3 py-2.5 text-sm"
            [attr.title]="nombreDeOrganizacion(u)"
          >
            {{ nombreDeOrganizacion(u) }}
          </p>
        }
      </section>
      <section class="flex min-w-0 flex-col gap-2" data-slot="ficha-rol">
        <div>
          <h3 class="text-sm font-semibold">{{ i18n.t('admin.users.drawer.rolesTitle') }}</h3>
          <p class="text-xs text-muted-foreground">{{ i18n.t('admin.users.drawer.rolesHint') }}</p>
        </div>
        <hlm-radio-group
          class="min-w-0 gap-2"
          [name]="'role-' + u.id"
          [value]="selectedRoleId(u)"
          [disabled]="store.hasPendingMove(u)"
          (valueChange)="pickRole(u, $event)"
        >
          @for (role of roles(); track role.id) {
            <label
              data-slot="tarjeta-de-rol"
              class="flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5 hover:bg-accent/60"
              [class.border-primary]="selectedRoleId(u) === role.id"
              [class.bg-accent]="selectedRoleId(u) === role.id"
              [class.opacity-60]="!role.isActive"
            >
              <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                <span class="flex min-w-0 items-center gap-2 text-sm font-medium">
                  <span class="truncate" [attr.title]="role.name">{{ role.name }}</span>
                  @if (rolesChanged(u) && selectedRoleId(u) === role.id) {
                    <span hlmBadge variant="secondary" class="shrink-0">{{ i18n.t('admin.common.unsaved') }}</span>
                  }
                </span>
                @if (role.description) {
                  <small class="line-clamp-2 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {{ role.description }}
                  </small>
                }
              </span>
              <hlm-radio class="shrink-0" [value]="role.id" [disabled]="!role.isActive" [attr.aria-label]="role.name">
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
  `,
})
export class FichaUsuarioComponent {
  readonly store = inject(AdminStore);
  readonly i18n = inject(I18nService);
  readonly labels = inject(AdminLabels);
  readonly caps = inject(CAPABILITIES);
  readonly P = P;

  readonly usuario = input.required<ApiAdminUser | null>();

  readonly organizationId = computed(() => {
    const user = this.usuario();
    return user ? (this.store.userOrganizationId(user) ?? null) : null;
  });

  readonly roles = computed(() => this.store.rolesOf(this.organizationId() ?? undefined));

  readonly puedeMover = computed(
    () =>
      this.caps.allows(P.administracion.usuarios.organizacion.editar) && this.store.organizationOptions().length > 1,
  );

  constructor() {
    effect(() => {
      const organizationId = this.organizationId();
      if (organizationId) void this.store.cargarRolesDe(organizationId);
    });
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
