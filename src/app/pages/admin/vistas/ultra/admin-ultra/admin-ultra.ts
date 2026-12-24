import { Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SessionApi } from '@core/api';
import { AdministracionDeOrganizacionComponent } from '../../../componentes/administracion-de-organizacion/administracion-de-organizacion';
import { UsuariosUltraComponent } from '../../../componentes/usuarios-ultra/usuarios-ultra';
import { AdminFachada } from '../../../admin.fachada';
import { SeccionDeAdminComponent } from '../../../componentes/seccion-de-admin/seccion-de-admin';
import { NavegacionDeAdminComponent } from '../../../componentes/navegacion-de-admin/navegacion-de-admin';

@Component({
  selector: 'app-admin-ultra',
  imports: [
    SeccionDeAdminComponent,
    NavegacionDeAdminComponent,
    UsuariosUltraComponent,
    AdministracionDeOrganizacionComponent,
  ],
  host: {
    class: 'grid min-h-0 min-w-0 flex-1 items-stretch gap-3.5',
    '[class]':
      "compacto() ? 'grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]' : 'grid-cols-[16rem_minmax(0,1fr)] grid-rows-[minmax(0,1fr)]'",
    '[attr.data-slot]': "compacto() ? 'admin-vista-compacta' : 'admin-ultra'",
    '[attr.data-page]': "compacto() ? null : 'admin'",
    '[attr.data-columnas-fijas]': "compacto() ? null : ''",
  },
  template: `
    <app-navegacion-de-admin [columna]="!compacto()" [conDelegacion]="superadmin()" [(delegacion)]="delegacion" />
    @if (delegacion() && superadmin()) {
      <div class="min-h-0 overflow-y-auto">
        <app-administracion-de-organizacion [plataforma]="true" />
      </div>
    } @else if (fachada.tab() === 'users') {
      <app-admin-usuarios-ultra [compacto]="compacto()" />
    } @else {
      <div
        class="relative flex min-h-0 min-w-0 flex-col"
        [class]="
          fachada.tab() === 'roles' ||
          fachada.tab() === 'flags' ||
          fachada.tab() === 'audit' ||
          fachada.tab() === 'errors' ||
          fachada.tab() === 'organizations'
            ? 'overflow-hidden [@media(max-height:690px)]:overflow-y-auto'
            : 'overflow-y-auto'
        "
        data-slot="zona-de-seccion"
      >
        <app-seccion-de-admin [ultrawide]="true" [compacto]="compacto()" />
      </div>
    }
  `,
})
export class AdminUltraComponent {
  readonly compacto = input(false);
  protected readonly delegacion = signal(false);
  protected readonly superadmin = signal(false);
  constructor() {
    inject(SessionApi)
      .session()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (session) => this.superadmin.set(session.isSuperAdmin === true),
        error: () => this.superadmin.set(false),
      });
  }
  protected readonly fachada = inject(AdminFachada);
}
