import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { Component, inject, input } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { PagerComponent } from '@ui/pager';
import { AdminFachada } from '@pages/admin/admin.fachada';
import { ApiAdminUser } from '@core/api';

@Component({
  selector: 'app-tabla-de-usuarios',
  imports: [ZonaDeCargaComponent, AvatarInicialesComponent, ChipEstadoComponent, PagerComponent],
  host: {
    class: '@container flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card',
    'data-slot': 'tabla-de-usuarios',
  },
  template: `
    <fin-zona-de-carga
      tipo="tabla"
      [cargando]="fachada.loading()"
      [hayDatos]="fachada.miembros().length > 0"
      [filas]="5"
      [columnas]="4"
      [vacioEnContenido]="true"
    >
      <div class="min-w-0 overflow-x-auto">
        <table
          data-tour="admin-usuarios"
          class="w-full border-collapse text-sm"
          [attr.aria-label]="i18n.t('admin.users.title')"
        >
          <thead>
            <tr
              class="border-b border-border bg-muted/40 text-start text-xs uppercase tracking-wide text-muted-foreground"
            >
              <th scope="col" class="px-4 py-2.5 text-start font-semibold">{{ i18n.t('admin.users.column.user') }}</th>
              <th scope="col" class="px-3 py-2.5 text-start font-semibold @max-[36rem]:hidden">
                {{ i18n.t('admin.users.column.roles') }}
              </th>
              <th scope="col" class="px-3 py-2.5 text-start font-semibold">
                {{ i18n.t('admin.users.column.status') }}
              </th>
              @if (conOrganizacion()) {
                <th scope="col" class="px-3 py-2.5 text-start font-semibold">
                  {{ i18n.t('admin.roles.drawer.organizationLabel') }}
                </th>
              }
              @if (conActividad()) {
                <th scope="col" class="px-3 py-2.5 text-start font-semibold">
                  {{ i18n.t('admin.users.column.lastAccess') }}
                </th>
              }
              <th scope="col" class="px-3 py-2.5 text-end font-semibold">{{ i18n.t('admin.common.actions') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (usuario of fachada.miembros(); track usuario.id) {
              <tr
                class="border-b border-border last:border-b-0 hover:bg-accent/40 data-[seleccionado=true]:bg-accent"
                [attr.data-seleccionado]="fachada.usuarioId() === usuario.id"
              >
                <td class="min-w-[13rem] px-4 py-1.5">
                  <span class="flex min-w-0 items-center gap-3">
                    <fin-avatar [nombre]="usuario.displayName" tamano="sm" />
                    <span class="grid min-w-0">
                      <b class="truncate">{{ usuario.displayName }}</b>
                      <small class="truncate text-xs text-muted-foreground">{{ usuario.email }}</small>
                    </span>
                  </span>
                </td>
                <td class="max-w-[9rem] px-3 py-1.5 @max-[36rem]:hidden">
                  <span
                    class="inline-block max-w-full truncate rounded-md bg-muted px-2 py-0.5 align-middle text-xs font-medium"
                    [attr.title]="usuario.roles[0] || i18n.t('admin.users.directAccess')"
                    >{{ usuario.roles[0] || i18n.t('admin.users.directAccess') }}</span
                  >
                </td>
                <td class="px-3 py-1.5">
                  <fin-chip-estado [tono]="fachada.isUserActive(usuario) ? 'exito' : 'neutro'">
                    {{
                      i18n.t(fachada.isUserActive(usuario) ? 'admin.users.state.active' : 'admin.users.state.inactive')
                    }}
                  </fin-chip-estado>
                  @if (fachada.userHasChanges(usuario)) {
                    <span class="ms-1 text-xs text-warning">{{ i18n.t('admin.common.unsaved') }}</span>
                  }
                </td>
                @if (conOrganizacion()) {
                  <td class="max-w-[10rem] truncate px-3 py-1.5" [attr.title]="organizacion(usuario)">
                    {{ organizacion(usuario) }}
                  </td>
                }
                @if (conActividad()) {
                  <td class="px-3 py-1.5 whitespace-nowrap text-muted-foreground">
                    {{ usuario.lastSeenAt ? labels.dateTime(usuario.lastSeenAt) : i18n.t('admin.users.noAccess') }}
                  </td>
                }
                <td class="px-3 py-1.5 text-end">
                  @if (fachada.puedeAbrirUsuario()) {
                    <button
                      type="button"
                      class="min-h-8 rounded-lg border border-border px-3 text-sm font-semibold pointer-coarse:min-h-11 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                      [attr.aria-label]="i18n.t('admin.organizations.manage') + ': ' + usuario.displayName"
                      [attr.aria-pressed]="fachada.usuarioId() === usuario.id"
                      (click)="fachada.elegirUsuario(usuario.id)"
                    >
                      {{ i18n.t('admin.organizations.manage') }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td
                  [attr.colspan]="4 + (conOrganizacion() ? 1 : 0) + (conActividad() ? 1 : 0)"
                  class="p-6 text-center text-muted-foreground"
                >
                  {{ i18n.t('admin.users.noResults') }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (fachada.usersTotal() > fachada.usersSize) {
        <fin-pager
          [compactoEnMovil]="true"
          class="border-t border-border px-4 py-2.5"
          [page]="fachada.usersPage()"
          [size]="fachada.usersSize"
          [total]="fachada.usersTotal()"
          [summary]="i18n.t('admin.users.countLabel', { count: fachada.users().length })"
          (pageChange)="fachada.cargarUsuarios($event)"
        />
      }
    </fin-zona-de-carga>
  `,
})
export class TablaDeUsuariosComponent {
  protected readonly fachada = inject(AdminFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly labels = this.fachada.labels;
  readonly conOrganizacion = input(true);
  readonly conActividad = input(true);

  protected organizacion(usuario: ApiAdminUser): string {
    const id = this.fachada.targetOrganizationId(usuario);
    return this.fachada.organizations().find((org) => org.id === id)?.name ?? '—';
  }
}
