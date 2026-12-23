import { Component, computed, inject } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Pantalla } from '@ui/pantalla';
import { HlmButton } from '@spartan-ng/helm/button';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { AdminFachada } from '../../admin.fachada';

@Component({
  selector: 'app-admin-overview',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, HlmButton, IconComponent],
  host: {
    class: 'grid min-w-0 gap-4 min-[1280px]:grid-cols-[minmax(18rem,0.65fr)_minmax(0,1.35fr)] min-[1280px]:items-start',
  },
  template: `
    @if (!tableta()) {
      <label class="grid gap-2 font-semibold">
        <span>{{ i18n.t('admin.tabs.organizations') }}</span>
        <span
          class="grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card px-3.5"
        >
          <fin-icon name="organization" />
          <select
            class="min-h-11 w-full appearance-none bg-transparent font-semibold outline-none"
            [value]="organizacionActual()?.id ?? ''"
            (change)="fachada.elegirOrganizacion($any($event.target).value)"
          >
            @for (organizacion of fachada.organizations(); track organizacion.id) {
              <option [value]="organizacion.id">{{ organizacion.name }}</option>
            }
          </select>
          <fin-icon name="chevronDown" />
        </span>
      </label>
    }
    @if (tableta()) {
      <section class="min-w-0 rounded-card border border-border bg-card p-4" data-slot="admin-miembros">
        <header class="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 class="text-lg font-semibold">{{ i18n.t('admin.overview.members') }}</h2>
          <button hlmBtn variant="outline" type="button" class="min-h-11 gap-2" (click)="fachada.abrirSeccion('users')">
            <fin-icon name="next" aria-hidden="true" /> {{ i18n.t('admin.tabs.users') }}
          </button>
        </header>
        <ul class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-2">
          @for (usuario of miembrosVisuales().slice(0, 4); track usuario.id) {
            <li class="min-w-0">
              <button
                hlmBtn
                variant="ghost"
                type="button"
                class="flex h-auto min-h-14 w-full justify-start gap-2 rounded-lg border border-border px-3 py-2 text-start whitespace-normal"
                (click)="fachada.abrirSeccion('users'); fachada.elegirUsuario(usuario.id)"
              >
                <fin-avatar [nombre]="usuario.displayName" tamano="sm" class="shrink-0" />
                <span class="grid min-w-0 flex-1 gap-0.5">
                  <strong class="[overflow-wrap:anywhere]">{{ usuario.displayName }}</strong>
                  <small class="text-xs text-muted-foreground [overflow-wrap:anywhere]">{{
                    usuario.roles[0] || i18n.t('admin.users.directAccess')
                  }}</small>
                </span>
                <fin-icon name="next" class="shrink-0" aria-hidden="true" />
              </button>
            </li>
          } @empty {
            <li class="text-sm text-muted-foreground">{{ i18n.t('admin.users.noResults') }}</li>
          }
        </ul>
      </section>
    } @else {
      <article
        class="overflow-hidden rounded-card border border-border bg-card min-[600px]:max-[1279.98px]:border-0 min-[600px]:max-[1279.98px]:shadow-card"
        data-slot="admin-miembros"
      >
        <header class="flex items-center justify-between px-4 pt-3 pb-1">
          <h2 class="text-base font-bold">{{ i18n.t('admin.overview.members') }}</h2>
          <button
            type="button"
            class="grid size-11 place-items-center rounded-lg text-primary hover:bg-accent"
            [attr.aria-label]="i18n.t('admin.tabs.users')"
            (click)="fachada.tab.set('users')"
          >
            <fin-icon name="plus" />
          </button>
        </header>
        <ul class="divide-y divide-border">
          @for (usuario of miembrosVisuales(); track usuario.id) {
            <li>
              <button
                type="button"
                class="flex min-h-[4.5rem] w-full items-center gap-3 px-4 py-3 text-start hover:bg-accent"
                (click)="fachada.tab.set('users')"
              >
                <fin-avatar [nombre]="usuario.displayName" />
                <span class="grid min-w-0 flex-1">
                  <strong class="truncate">{{ usuario.displayName }}</strong>
                  <small class="truncate text-muted-foreground">{{
                    usuario.roles[0] || i18n.t('admin.users.directAccess')
                  }}</small>
                </span>
                <fin-chip-estado [tono]="fachada.isUserActive(usuario) ? 'exito' : 'neutro'">
                  {{
                    i18n.t(fachada.isUserActive(usuario) ? 'admin.users.state.active' : 'admin.users.state.inactive')
                  }}
                </fin-chip-estado>
                <fin-icon name="next" />
              </button>
            </li>
          }
        </ul>
      </article>
    }
  `,
})
export class AdminOverviewComponent {
  readonly fachada = inject(AdminFachada);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');

  readonly organizacionActual = this.fachada.organizacionActual;
  readonly miembrosVisuales = this.fachada.miembrosDeOrganizacion;
}
