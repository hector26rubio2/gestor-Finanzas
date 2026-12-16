import { Component, inject, input } from '@angular/core';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-perfil-de-usuario',
  imports: [AvatarInicialesComponent, IconComponent],
  host: { class: 'block min-w-0', 'data-slot': 'perfil-de-usuario' },
  template: `
    @if (fachada.usuario(); as usuario) {
      <article
        class="flex items-center gap-3.5 rounded-2xl bg-card p-4"
        [class]="conChevron() || sinBorde() ? 'shadow-card' : 'border border-border'"
        aria-labelledby="preferences-profile-name"
      >
        <fin-avatar [nombre]="usuario.name" [foto]="usuario.photoUrl" [tamano]="grande() ? 'lg' : 'md'" />
        <span class="min-w-0 flex-1">
          <strong id="preferences-profile-name" class="block whitespace-normal [overflow-wrap:anywhere]">{{
            usuario.name
          }}</strong>
          <small class="block whitespace-normal [overflow-wrap:anywhere] text-muted-foreground">{{
            usuario.email
          }}</small>
        </span>
        @if (conChevron()) {
          <fin-icon name="next" class="text-muted-foreground" />
        }
      </article>
    }
  `,
})
export class PerfilDeUsuarioComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly grande = input(true);
  readonly conChevron = input(false);
  readonly sinBorde = input(false);
}
