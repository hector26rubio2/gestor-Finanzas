import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { Pantalla } from '@ui/pantalla';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon/icon';
import { AdminStore } from '../admin.store';

@Component({
  selector: 'app-admin-overview',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, IconComponent],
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
            (change)="organizacionId.set($any($event.target).value)"
          >
            @for (organizacion of store.organizations(); track organizacion.id) {
              <option [value]="organizacion.id">{{ organizacion.name }}</option>
            }
          </select>
          <fin-icon name="chevronDown" />
        </span>
      </label>
    }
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
          (click)="store.tab.set('users')"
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
              (click)="store.tab.set('users')"
            >
              <fin-avatar [nombre]="usuario.displayName" />
              <span class="grid min-w-0 flex-1">
                <strong class="truncate">{{ usuario.displayName }}</strong>
                <small class="truncate text-muted-foreground">{{
                  usuario.roles[0] || i18n.t('admin.users.directAccess')
                }}</small>
              </span>
              <fin-chip-estado [tono]="store.isUserActive(usuario) ? 'exito' : 'neutro'">
                {{ i18n.t(store.isUserActive(usuario) ? 'admin.users.state.active' : 'admin.users.state.inactive') }}
              </fin-chip-estado>
              <fin-icon name="next" />
            </button>
          </li>
        }
      </ul>
    </article>
  `,
})
export class AdminOverviewComponent {
  readonly store = inject(AdminStore);
  readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly tableta = computed(() => this.pantalla.dispositivo() === 'tableta');

  readonly organizacionId = signal('');
  readonly organizacionActual = computed(
    () =>
      this.store.organizations().find((organizacion) => organizacion.id === this.organizacionId()) ??
      this.store.organizations()[0] ??
      null,
  );
  readonly miembrosVisuales = computed(() => {
    const id = this.organizacionActual()?.id;
    return id
      ? this.store.users().filter((usuario) => this.store.targetOrganizationId(usuario) === id)
      : this.store.users();
  });
}
