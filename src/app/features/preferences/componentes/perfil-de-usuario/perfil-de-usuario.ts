import { Component, inject, input } from '@angular/core';
import { AvatarInicialesComponent } from '@ui/avatar';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-perfil-de-usuario',
  imports: [AvatarInicialesComponent],
  host: { class: 'block min-w-0', 'data-slot': 'perfil-de-usuario' },
  template: `
    @if (fachada.usuario(); as usuario) {
      <article
        class="flex items-center gap-3"
        [class]="plano() ? 'p-1' : 'rounded-card bg-card p-4 shadow-card'"
        aria-labelledby="preferences-profile-name"
      >
        <fin-avatar [nombre]="usuario.name" [foto]="usuario.photoUrl" [tamano]="plano() ? 'md' : 'lg'" />
        <span class="min-w-0 flex-1">
          <strong id="preferences-profile-name" class="block whitespace-normal [overflow-wrap:anywhere]">{{
            usuario.name
          }}</strong>
          <small class="block whitespace-normal [overflow-wrap:anywhere] text-muted-foreground">{{
            usuario.email
          }}</small>
        </span>
      </article>
    }
  `,
})
export class PerfilDeUsuarioComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
}
