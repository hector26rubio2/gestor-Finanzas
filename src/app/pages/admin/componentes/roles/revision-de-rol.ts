import { Component, inject } from '@angular/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { SearchFieldComponent } from '@ui/search-field';
import { RolesFachada } from './roles.fachada';

@Component({
  selector: 'app-admin-revision-de-rol',
  imports: [HlmBadge, HlmButton, IconComponent, SearchFieldComponent],
  template: `
    <section
      class="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-xl border border-border bg-card p-4"
      data-slot="revision-de-rol"
      [attr.aria-label]="f.i18n.t('admin.roles.ultra.title')"
    >
      <header class="flex shrink-0 items-start gap-3">
        <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
          <fin-icon name="shield" />
        </span>
        <div class="min-w-0">
          <h3 class="text-sm font-semibold">{{ f.i18n.t('admin.roles.ultra.title') }}</h3>
          <p class="text-xs text-muted-foreground">{{ f.i18n.t('admin.roles.ultra.hint') }}</p>
        </div>
      </header>
      @if (f.rolSeleccionado(); as rol) {
        <div class="grid min-w-0 shrink-0 gap-2 rounded-lg border border-border/80 p-3">
          <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <strong class="min-w-0 text-sm [overflow-wrap:anywhere]">{{ rol.name }}</strong>
            <span hlmBadge [variant]="f.isRoleActive(rol) ? 'secondary' : 'outline'">
              {{ f.i18n.t(f.isRoleActive(rol) ? 'admin.users.state.active' : 'admin.roles.inactiveBadge') }}
            </span>
          </div>
          @if (rol.organizationName) {
            <small class="text-xs text-muted-foreground"
              >{{ f.i18n.t('admin.roles.drawer.organizationLabel') }}: {{ rol.organizationName }}</small
            >
          }
          <p class="line-clamp-2 text-xs [overflow-wrap:anywhere] text-muted-foreground">
            {{ rol.description || f.i18n.t('admin.roles.noDescription') }}
          </p>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span hlmBadge variant="outline">{{
              f.i18n.t(rol.permissions.length === 1 ? 'admin.roles.actionCount' : 'admin.roles.actionsCount', {
                count: rol.permissions.length,
              })
            }}</span>
            @if (f.puedeEditar() && rol.editable !== false) {
              <button hlmBtn size="sm" variant="outline" type="button" (click)="f.editing.set(rol)">
                <fin-icon name="edit" />{{ f.i18n.t('admin.roles.actions.edit') }}
              </button>
            }
          </div>
        </div>
        <fin-search-field
          class="w-full shrink-0"
          [value]="f.filtroDePermisos()"
          (valueChange)="f.filtroDePermisos.set($event)"
          [placeholder]="f.i18n.t('admin.roles.ultra.search')"
          [ariaLabel]="f.i18n.t('admin.roles.ultra.search')"
        />
        <div
          class="min-h-0 min-w-0 flex-1 space-y-1 overflow-y-auto overscroll-contain"
          data-slot="permisos-del-rol-scroll"
        >
          @for (modulo of f.permisosDelRol(); track modulo.id) {
            <details class="group min-w-0 rounded-lg border border-border" [open]="!!f.filtroDePermisos().trim()">
              <summary
                class="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span class="min-w-0 text-xs font-semibold [overflow-wrap:anywhere]">{{ modulo.nombre }}</span>
                <span class="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <span class="tabular-nums">{{ modulo.acciones.length }}</span>
                  <fin-icon name="next" class="group-open:rotate-90" />
                </span>
              </summary>
              <ul class="grid divide-y divide-border border-t border-border px-3">
                @for (accion of modulo.acciones; track accion.code) {
                  <li class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-1.5">
                    <span class="grid min-w-0 text-xs [overflow-wrap:anywhere]">
                      <span>{{ accion.description }}</span>
                      @if (accion.description !== accion.code) {
                        <code class="text-muted-foreground">{{ accion.code }}</code>
                      }
                    </span>
                    <span hlmBadge variant="outline">{{ accion.action }}</span>
                  </li>
                }
              </ul>
            </details>
          } @empty {
            <p class="p-2 text-xs text-muted-foreground" role="status">
              {{ f.i18n.t('admin.permissions.picker.empty') }}
            </p>
          }
        </div>
      } @else {
        <p class="rounded-lg bg-muted/50 px-3 py-4 text-sm text-muted-foreground">
          {{ f.i18n.t('admin.roles.ultra.empty') }}
        </p>
      }
      <p class="mt-auto shrink-0 border-t border-border pt-3 text-xs text-muted-foreground">
        {{ f.i18n.t('admin.roles.ultra.impact') }}
      </p>
    </section>
  `,
})
export class RevisionDeRolComponent {
  readonly f = inject(RolesFachada);
}
