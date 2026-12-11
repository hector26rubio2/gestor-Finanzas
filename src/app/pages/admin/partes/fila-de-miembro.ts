import { Component, inject, input, output } from '@angular/core';
import { ApiAdminUser } from '@core/api';
import { I18nService } from '@core/i18n';
import { AvatarInicialesComponent } from '@ui/avatar';
import { ChipEstadoComponent } from '@ui/chips';
import { IconComponent } from '@ui/icon';
import { AdminStore } from '@pages/admin/admin.store';

@Component({
  selector: 'app-fila-de-miembro',
  imports: [AvatarInicialesComponent, ChipEstadoComponent, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'fila-de-miembro' },
  template: `
    @if (movil()) {
      <button
        type="button"
        data-slot="fila-movil"
        class="flex min-h-[4.5rem] w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        [disabled]="!abrible()"
        (click)="elegido.emit(usuario().id)"
      >
        <fin-avatar [nombre]="usuario().displayName" tamano="md" />
        <span class="grid min-w-0 flex-1">
          <strong class="line-clamp-2 text-sm [overflow-wrap:anywhere]" [attr.title]="usuario().displayName">{{
            usuario().displayName
          }}</strong>
          <small class="line-clamp-1 text-xs text-muted-foreground" data-slot="rol-de-miembro">{{
            usuario().roles[0] || i18n.t('admin.users.directAccess')
          }}</small>
          <span class="sr-only" data-slot="correo-de-miembro" [attr.title]="usuario().email">{{
            usuario().email
          }}</span>
        </span>
        <fin-chip-estado [tono]="store.isUserActive(usuario()) ? 'exito' : 'neutro'">
          {{ i18n.t(store.isUserActive(usuario()) ? 'admin.users.state.active' : 'admin.users.state.inactive') }}
        </fin-chip-estado>
        @if (abrible()) {
          <fin-icon name="next" class="shrink-0 text-muted-foreground" />
        }
      </button>
    } @else {
      <button
        type="button"
        class="flex compacto:grid compacto:grid-cols-[2.5rem_minmax(0,1fr)_1rem] min-h-[4.5rem] w-full min-w-0 items-center gap-3 rounded-xl px-3 py-2 text-start transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[seleccionado=true]:bg-accent"
        [attr.data-seleccionado]="seleccionado()"
        [attr.aria-current]="seleccionado() ? 'true' : null"
        [disabled]="!abrible()"
        (click)="elegido.emit(usuario().id)"
      >
        <fin-avatar [nombre]="usuario().displayName" tamano="md" />
        <span class="grid min-w-0 flex-1">
          <strong
            class="text-sm min-[600px]:truncate compacto:line-clamp-2 compacto:[overflow-wrap:anywhere]"
            [attr.title]="usuario().displayName"
            >{{ usuario().displayName }}</strong
          >
          <small
            class="truncate text-xs text-muted-foreground"
            data-slot="correo-de-miembro"
            [attr.title]="usuario().email"
          >
            {{ usuario().email }}
          </small>
        </span>
        <span
          class="flex min-w-0 shrink-0 flex-col items-end gap-1 compacto:col-start-2 compacto:row-start-2 compacto:flex-row compacto:flex-wrap compacto:items-start"
        >
          <span
            data-slot="chip-rol"
            class="max-w-28 truncate compacto:max-w-full compacto:whitespace-normal compacto:[overflow-wrap:anywhere] rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"
          >
            {{ usuario().roles[0] || i18n.t('admin.users.directAccess') }}
          </span>
          <fin-chip-estado [tono]="store.isUserActive(usuario()) ? 'exito' : 'neutro'">
            {{ i18n.t(store.isUserActive(usuario()) ? 'admin.users.state.active' : 'admin.users.state.inactive') }}
          </fin-chip-estado>
        </span>
        @if (abrible()) {
          <fin-icon name="next" class="shrink-0 text-muted-foreground compacto:col-start-3 compacto:row-start-1" />
        }
      </button>
    }
  `,
})
export class FilaDeMiembroComponent {
  protected readonly store = inject(AdminStore);
  protected readonly i18n = inject(I18nService);
  readonly usuario = input.required<ApiAdminUser>();
  readonly seleccionado = input(false);
  readonly abrible = input(true);
  readonly movil = input(false);
  readonly elegido = output<string>();
}
