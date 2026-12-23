import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { Component, computed, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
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
    PagerComponent,
    HlmButton,
    HlmTableImports,
  ],
  host: {
    class: '@container flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card',
    'data-slot': 'tabla-de-usuarios',
    '[class.min-h-0]': 'tableta()',
    '[class.flex-1]': 'tableta()',
  },
  template: `
    <fin-zona-de-carga
      [class]="ultrawide() || tableta() ? 'flex min-h-0 flex-1 flex-col' : ''"
      tipo="tabla"
      [cargando]="fachada.loading()"
      [hayDatos]="filas().length > 0"
      [filas]="5"
      [columnas]="4"
      [vacioEnContenido]="true"
    >
      @if (tableta()) {
        <ul
          data-slot="directorio-de-usuarios-tableta"
          data-tour="admin-usuarios"
          class="min-h-0 min-w-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          tabindex="0"
          [attr.aria-label]="i18n.t('admin.users.title')"
        >
          @for (usuario of filas(); track usuario.id) {
            <li
              data-slot="fila-de-usuario-tableta"
              class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2 data-[seleccionado=true]:bg-accent/40"
              [attr.data-seleccionado]="fachada.usuarioId() === usuario.id"
            >
              <div class="flex min-w-0 items-center gap-3">
                <fin-avatar [nombre]="usuario.displayName" tamano="sm" class="shrink-0" />
                <div class="grid min-w-0 flex-1 gap-0.5">
                  <h3 class="text-base font-semibold leading-tight [overflow-wrap:anywhere]">
                    {{ usuario.displayName }}
                  </h3>
                  <p class="text-sm text-muted-foreground [overflow-wrap:anywhere]">{{ usuario.email }}</p>
                </div>
              </div>
              <div class="col-start-1 flex min-w-0 flex-wrap items-center gap-1.5 ps-10">
                <fin-chip-estado
                  [tono]="fachada.estadoUsuario(usuario) === 'admin.users.state.active' ? 'exito' : 'neutro'"
                >
                  {{ i18n.t(fachada.estadoUsuario(usuario)) }}
                </fin-chip-estado>
                @for (rol of usuario.roles; track $index) {
                  <span class="min-w-0 rounded-md bg-muted px-2 py-0.5 text-xs font-medium [overflow-wrap:anywhere]">{{
                    rol
                  }}</span>
                } @empty {
                  <span class="text-xs text-muted-foreground">{{ i18n.t('admin.users.directAccess') }}</span>
                }
                @if (fachada.userHasChanges(usuario)) {
                  <span class="text-xs text-warning">{{ i18n.t('admin.common.unsaved') }}</span>
                }
              </div>
              @if (fachada.puedeAbrirUsuario()) {
                <div class="col-start-2 row-start-1 row-span-2 flex justify-end">
                  <button
                    hlmBtn
                    type="button"
                    variant="outline"
                    class="min-h-11 gap-2"
                    [attr.aria-label]="i18n.t('admin.organizations.manage') + ': ' + usuario.displayName"
                    [attr.aria-pressed]="fachada.usuarioId() === usuario.id"
                    (click)="fachada.elegirUsuario(usuario.id)"
                  >
                    {{ i18n.t('admin.organizations.manage') }}
                  </button>
                </div>
              }
            </li>
          } @empty {
            <li class="p-6 text-center text-muted-foreground">{{ i18n.t('admin.users.noResults') }}</li>
          }
        </ul>
      } @else {
        <div
          class="min-w-0"
          [class]="
            ultrawide()
              ? 'min-h-0 flex-1 overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
              : 'overflow-x-auto'
          "
          [attr.tabindex]="ultrawide() ? 0 : null"
          [attr.role]="ultrawide() ? 'region' : null"
          [attr.aria-label]="ultrawide() ? i18n.t('table.scrollRegion', { label: i18n.t('admin.users.title') }) : null"
          data-slot="cuerpo-de-usuarios"
        >
          <table
            hlmTable
            data-tour="admin-usuarios"
            class="w-full border-collapse text-sm"
            [attr.aria-label]="i18n.t('admin.users.title')"
          >
            <thead hlmTHead [class]="ultrawide() ? 'sticky top-0 z-[1] bg-card' : ''">
              <tr
                hlmTr
                class="border-b border-border bg-muted/40 text-start text-xs uppercase tracking-wide text-muted-foreground"
              >
                <th hlmTh scope="col" class="px-4 py-2.5 text-start font-semibold">
                  {{ i18n.t('admin.users.column.user') }}
                </th>
                <th hlmTh scope="col" class="px-3 py-2.5 text-start font-semibold @max-[36rem]:hidden">
                  {{ i18n.t('admin.users.column.roles') }}
                </th>
                <th hlmTh scope="col" class="px-3 py-2.5 text-start font-semibold">
                  {{ i18n.t('admin.users.column.status') }}
                </th>
                @if (conOrganizacion()) {
                  <th hlmTh scope="col" class="px-3 py-2.5 text-start font-semibold">
                    {{ i18n.t('admin.roles.drawer.organizationLabel') }}
                  </th>
                }
                @if (conActividad()) {
                  <th hlmTh scope="col" class="px-3 py-2.5 text-start font-semibold">
                    {{ i18n.t('admin.users.column.lastAccess') }}
                  </th>
                }
                <th hlmTh scope="col" class="px-3 py-2.5 text-end font-semibold">
                  {{ i18n.t('admin.common.actions') }}
                </th>
              </tr>
            </thead>
            <tbody hlmTBody>
              @for (usuario of filas(); track usuario.id) {
                <tr
                  hlmTr
                  class="border-b border-border last:border-b-0 hover:bg-accent/40 data-[seleccionado=true]:bg-accent"
                  [attr.data-seleccionado]="fachada.usuarioId() === usuario.id"
                >
                  <td hlmTd class="min-w-[13rem] px-4 py-1.5" [class]="compacta() ? 'min-w-44!' : ''">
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
                  <td
                    hlmTd
                    class="max-w-[9rem] px-3 py-1.5 @max-[36rem]:hidden"
                    [class]="compacta() ? 'max-w-28!' : ''"
                  >
                    <span
                      class="inline-block max-w-full truncate rounded-md bg-muted px-2 py-0.5 align-middle text-xs font-medium"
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
                    <td
                      hlmTd
                      class="px-3 py-1.5 whitespace-nowrap text-muted-foreground"
                      [class]="compacta() ? 'whitespace-normal!' : ''"
                    >
                      {{ usuario.lastSeenAt ? labels.dateTime(usuario.lastSeenAt) : i18n.t('admin.users.noAccess') }}
                    </td>
                  }
                  <td hlmTd class="px-3 py-1.5 text-end">
                    @if (fachada.puedeAbrirUsuario()) {
                      <button
                        hlmBtn
                        size="sm"
                        variant="outline"
                        type="button"
                        class="min-h-8 rounded-lg border border-border px-3 text-sm font-semibold pointer-coarse:min-h-11 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                        [class]="ultrawide() ? 'h-8! min-h-8! px-2.5' : ''"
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
      }
      @if (fachada.usersTotal() > fachada.usersSize) {
        <fin-pager
          [compactoEnMovil]="true"
          class="shrink-0 border-t border-border px-4"
          [class]="ultrawide() ? 'py-1 [&_button]:size-8!' : 'py-2.5'"
          [page]="fachada.usersPage()"
          [size]="fachada.usersSize"
          [total]="fachada.usersTotal()"
          [summary]="
            i18n.t('admin.users.countLabel', { count: tableta() ? fachada.usersTotal() : fachada.users().length })
          "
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
  readonly ultrawide = input(false);
  readonly compacta = input(false);
  readonly tableta = input(false);
  protected readonly filas = computed(() =>
    this.ultrawide() ? this.fachada.miembrosActuales() : this.fachada.miembros(),
  );

  protected organizacion(usuario: ApiAdminUser): string {
    const id = this.fachada.targetOrganizationId(usuario);
    return this.fachada.organizations().find((org) => org.id === id)?.name ?? '—';
  }
}
