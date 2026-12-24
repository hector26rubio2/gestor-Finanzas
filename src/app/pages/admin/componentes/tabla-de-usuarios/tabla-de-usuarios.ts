import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { PagerComponent } from '@ui/pager';
import { AdminFachada } from '@pages/admin/admin.fachada';
import { ApiAdminUser } from '@core/api';

@Component({
  selector: 'app-tabla-de-usuarios',
  imports: [
    HlmTooltip,
    ZonaDeCargaComponent,
    AvatarInicialesComponent,
    ChipEstadoComponent,
    IconComponent,
    PagerComponent,
    HlmButton,
    HlmTableImports,
  ],
  host: {
    class: '@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
    'data-slot': 'tabla-de-usuarios',
  },
  template: `
    <fin-zona-de-carga
      class="flex min-h-0 flex-1 flex-col"
      tipo="tabla"
      [cargando]="fachada.loading()"
      [hayDatos]="filas().length > 0"
      [filas]="5"
      [columnas]="4"
      [vacioEnContenido]="true"
    >
      <div
        class="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        tabindex="0"
        role="region"
        [attr.aria-label]="i18n.t('table.scrollRegion', { label: i18n.t('admin.users.title') })"
        data-slot="cuerpo-de-usuarios"
      >
        <table
          hlmTable
          data-tour="admin-usuarios"
          class="w-full border-collapse text-sm"
          [attr.aria-label]="i18n.t('admin.users.title')"
        >
          <thead hlmTHead class="sticky top-0 z-[1] bg-card">
            <tr hlmTr class="border-b border-border text-start text-xs text-muted-foreground">
              <th hlmTh scope="col" class="px-4 py-2.5 text-start font-medium">
                {{ i18n.t('admin.users.column.user') }}
              </th>
              <th hlmTh scope="col" class="px-3 py-2.5 text-start font-medium @max-[36rem]:hidden">
                {{ i18n.t('admin.users.column.roles') }}
              </th>
              <th hlmTh scope="col" class="px-3 py-2.5 text-start font-medium">
                {{ i18n.t('admin.users.column.status') }}
              </th>
              @if (conOrganizacion()) {
                <th hlmTh scope="col" class="px-3 py-2.5 text-start font-medium">
                  {{ i18n.t('admin.roles.drawer.organizationLabel') }}
                </th>
              }
              @if (conActividad()) {
                <th hlmTh scope="col" class="px-3 py-2.5 text-start font-medium">
                  {{ i18n.t('admin.users.column.lastAccess') }}
                </th>
              }
              <th hlmTh scope="col" class="w-12 px-1 py-2.5">
                <span class="sr-only">{{ i18n.t('admin.common.actions') }}</span>
              </th>
            </tr>
          </thead>
          <tbody hlmTBody>
            @for (usuario of filas(); track usuario.id) {
              <tr
                hlmTr
                class="border-b border-border last:border-b-0 data-[seleccionado=true]:bg-accent"
                [class]="fachada.puedeAbrirUsuario() ? 'cursor-pointer hover:bg-accent/40' : ''"
                (click)="fachada.elegirUsuario(usuario.id)"
                [attr.data-seleccionado]="fachada.usuarioId() === usuario.id"
              >
                <td hlmTd class="min-w-44 px-4 py-1.5">
                  <span class="flex min-w-0 items-center gap-3">
                    <fin-avatar [nombre]="usuario.displayName" tamano="sm" />
                    <span class="grid min-w-0">
                      <b class="truncate">{{ usuario.displayName }}</b>
                      <small class="truncate text-xs text-muted-foreground">{{ usuario.email }}</small>
                      <small class="hidden text-xs text-muted-foreground [overflow-wrap:anywhere] @max-[36rem]:block">
                        <span class="sr-only">{{ i18n.t('admin.users.column.roles') }}: </span>
                        {{ usuario.roles[0] || i18n.t('admin.users.directAccess') }}
                      </small>
                    </span>
                  </span>
                </td>
                <td hlmTd class="max-w-[11rem] px-3 py-1.5 @max-[36rem]:hidden">
                  <span
                    class="inline-block max-w-full truncate align-middle"
                    [hlmTooltip]="usuario.roles[0] || i18n.t('admin.users.directAccess')"
                    >{{ usuario.roles[0] || i18n.t('admin.users.directAccess') }}</span
                  >
                </td>
                <td hlmTd class="px-3 py-1.5">
                  <fin-chip-estado
                    [tono]="fachada.estadoUsuario(usuario) === 'admin.users.state.active' ? 'exito' : 'neutro'"
                  >
                    {{ i18n.t(fachada.estadoUsuario(usuario)) }}
                  </fin-chip-estado>
                  @if (fachada.userHasChanges(usuario)) {
                    <span class="ms-1 text-xs text-warning">{{ i18n.t('admin.common.unsaved') }}</span>
                  }
                </td>
                @if (conOrganizacion()) {
                  <td hlmTd class="max-w-[10rem] truncate px-3 py-1.5" [hlmTooltip]="organizacion(usuario)">
                    {{ organizacion(usuario) }}
                  </td>
                }
                @if (conActividad()) {
                  <td hlmTd class="px-3 py-1.5 text-muted-foreground">
                    {{ usuario.lastSeenAt ? labels.dateTime(usuario.lastSeenAt) : i18n.t('admin.users.noAccess') }}
                  </td>
                }
                <td hlmTd class="px-1 py-1.5 text-end">
                  @if (fachada.puedeAbrirUsuario()) {
                    <button
                      hlmBtn
                      size="icon"
                      variant="ghost"
                      type="button"
                      class="size-11 rounded-full text-muted-foreground expandido:size-8"
                      [attr.aria-label]="i18n.t('admin.organizations.manage') + ': ' + usuario.displayName"
                      [attr.aria-pressed]="fachada.usuarioId() === usuario.id"
                      (click)="$event.stopPropagation(); fachada.elegirUsuario(usuario.id)"
                    >
                      <fin-icon name="next" />
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr hlmTr>
                <td
                  hlmTd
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
          class="shrink-0 border-t border-border px-4 py-2.5 expandido:py-1 expandido:[&_button]:size-8!"
          [page]="fachada.usersPage()"
          [size]="fachada.usersSize"
          [total]="fachada.usersTotal()"
          [summary]="i18n.t('admin.users.countLabel', { count: fachada.usersTotal() })"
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
  protected readonly filas = this.fachada.miembrosActuales;

  protected organizacion(usuario: ApiAdminUser): string {
    const id = this.fachada.targetOrganizationId(usuario);
    return this.fachada.organizations().find((org) => org.id === id)?.name ?? '—';
  }
}
