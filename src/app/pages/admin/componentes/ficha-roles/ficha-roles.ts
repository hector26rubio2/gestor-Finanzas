import { Component, computed, inject, input } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { ApiAdminRole, ApiAdminUser } from '@core/api';
import { FichaUsuarioFachada } from '@pages/admin/componentes/ficha-usuario/ficha-usuario.fachada';

@Component({
  selector: 'app-ficha-roles',
  imports: [HlmBadge],
  host: { class: 'contents' },
  templateUrl: './ficha-roles.html',
})
export class FichaRolesComponent {
  readonly f = inject(FichaUsuarioFachada);
  readonly u = input.required<ApiAdminUser>();

  readonly organizacionActual = input(false);
  readonly roles = computed(() => (this.organizacionActual() ? this.f.currentRoles() : this.f.roles()));

  seleccionado(): string | null {
    return this.organizacionActual() ? this.f.currentRoleId(this.u()) : this.f.selectedRoleId(this.u());
  }

  editable(role: ApiAdminRole): boolean {
    return this.organizacionActual()
      ? this.f.canPickCurrentRole(this.u(), role)
      : role.isActive && this.f.permite(this.f.P.administracion.usuarios.editar);
  }

  cambiado(): boolean {
    return this.organizacionActual() ? this.f.currentRoleChanged(this.u()) : this.f.rolesChanged(this.u());
  }

  elegir(role: ApiAdminRole): void {
    if (!this.editable(role)) return;
    if (this.organizacionActual()) this.f.pickCurrentRole(this.u(), role.id);
    else this.f.pickRole(this.u(), role.id);
  }

  tabIndex(role: ApiAdminRole): number {
    const activos = this.roles().filter((item) => this.editable(item));
    const enfocable = activos.find((item) => item.id === this.seleccionado()) ?? activos[0];
    return enfocable?.id === role.id ? 0 : -1;
  }

  navegar(event: KeyboardEvent, i: number): void {
    const paso = ['ArrowDown', 'ArrowRight'].includes(event.key)
      ? 1
      : ['ArrowUp', 'ArrowLeft'].includes(event.key)
        ? -1
        : 0;
    const roles = this.roles();
    if (!paso || !roles.length) return;
    event.preventDefault();
    for (let salto = 1; salto <= roles.length; salto++) {
      const indice = (roles.length + i + paso * salto) % roles.length;
      const siguiente = roles[indice];
      if (!this.editable(siguiente)) continue;
      this.elegir(siguiente);
      (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button')[indice]?.focus();
      return;
    }
  }
}
