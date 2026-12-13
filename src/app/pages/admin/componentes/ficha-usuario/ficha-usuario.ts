import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { IconComponent } from '@ui/icon';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';

import { UiSelectComponent } from '@ui/select';
import { AdminFilaInterruptorComponent } from '@pages/admin/componentes/panel/admin-fila-interruptor';
import { RESOURCE_FEATURE } from '@pages/admin/componentes/permission-picker/permission-sections';
import { AdminFachada } from '../../admin.fachada';

@Component({
  selector: 'app-ficha-usuario',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'ficha-usuario' },
  imports: [FormsModule, NgTemplateOutlet, HlmBadge, IconComponent, AdminFilaInterruptorComponent, UiSelectComponent],
  templateUrl: './ficha-usuario.html',
})
export class FichaUsuarioComponent {
  readonly fachada = inject(AdminFachada);
  readonly banderas = this.fachada.banderas;
  readonly permisos = this.fachada.permisos;
  readonly i18n = inject(I18nService);
  readonly labels = this.fachada.labels;
  readonly P = P;

  readonly user = input.required<ApiAdminUser | null>({ alias: 'usuario' });
  readonly movil = input(false);
  readonly abierta = signal<'organizacion' | 'rol' | 'permisos' | null>(null);

  readonly organizationId = computed(() => {
    const user = this.user();
    return user ? (this.fachada.userOrganizationId(user) ?? null) : null;
  });

  readonly organizationName = computed(() => {
    const id = this.organizationId();
    return this.fachada.organizationOptions().find((option) => option.value === id)?.label ?? '';
  });

  readonly roles = computed(() => this.fachada.rolesOf(this.organizationId() ?? undefined));

  readonly effective = computed(() => {
    const user = this.user();
    return user ? this.fachada.effectivePermissions(user) : [];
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
        void this.fachada.cargarRolesDe(organizationId);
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
    return this.fachada.userRoleIds(user)[0] ?? null;
  }

  pickRole(user: ApiAdminUser, roleId: unknown): void {
    if (typeof roleId === 'string') this.fachada.setUserRole(user, roleId);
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
    return !!organizationId && this.fachada.changes().some((c) => c.kind === 'userRoles' && c.userId === user.id);
  }
}
