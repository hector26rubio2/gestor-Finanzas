import { Component, inject, input } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { AvatarInicialesComponent } from '@ui/avatar';
import { IconComponent } from '@ui/icon';
import { PerfilDeUsuarioComponent } from '../perfil-de-usuario/perfil-de-usuario';
import { PreferencesFachada } from '../../preferences.fachada';

@Component({
  selector: 'app-navegacion-de-preferencias',
  imports: [AvatarInicialesComponent, HlmButton, HlmTooltip, IconComponent, PerfilDeUsuarioComponent],
  host: {
    class: 'grid min-w-0 content-start gap-3 rounded-card bg-card p-3 shadow-card',
    'data-slot': 'navegacion-de-preferencias',
  },
  template: `
    @if (!soloIconos()) {
      <app-perfil-de-usuario [plano]="true" />
    } @else if (fachada.usuario(); as usuario) {
      <fin-avatar class="justify-self-center" [nombre]="usuario.name" [foto]="usuario.photoUrl" tamano="md" />
    }
    <nav
      class="grid gap-3"
      [attr.aria-label]="fachada.i18n.t('preferences.sections.ariaLabel')"
      data-tour="preferencias-secciones"
    >
      @for (grupo of fachada.gruposDeSecciones(); track grupo.clave) {
        @if (grupo.secciones.length) {
          <div class="grid gap-1" role="group" [attr.aria-label]="grupo.titulo">
            @if (!soloIconos()) {
              <span class="px-3 text-xs text-muted-foreground" aria-hidden="true">{{ grupo.titulo }}</span>
            }
            @for (item of grupo.secciones; track item.id) {
              <button
                type="button"
                data-slot="seccion-de-preferencias"
                class="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-start text-sm font-medium hover:bg-accent/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-primary"
                [class.justify-center]="soloIconos()"
                [hlmTooltip]="soloIconos() ? fachada.i18n.t(item.label) : null"
                [attr.aria-label]="soloIconos() ? fachada.i18n.t(item.label) : null"
                [attr.aria-current]="fachada.seccion() === item.id ? 'page' : null"
                (click)="fachada.seccion.set(item.id)"
              >
                <fin-icon [name]="item.icon" class="flex-none [--icon-size:20px]" />
                @if (!soloIconos()) {
                  <span class="min-w-0 flex-1 leading-tight wrap-anywhere">{{ fachada.i18n.t(item.label) }}</span>
                  @if (fachada.seccion() === item.id) {
                    <fin-icon name="next" class="flex-none" />
                  }
                }
              </button>
            }
          </div>
        }
      }
    </nav>
    <button
      hlmBtn
      variant="ghost"
      type="button"
      data-slot="cerrar-sesion"
      class="min-h-11 rounded-xl px-2 font-semibold text-primary"
      [hlmTooltip]="soloIconos() ? fachada.i18n.t('preferences.logoutButton') : null"
      [attr.aria-label]="fachada.i18n.t('preferences.logoutButton')"
      (click)="fachada.logout()"
    >
      <fin-icon name="logout" />
      @if (!soloIconos()) {
        {{ fachada.i18n.t('preferences.logoutButton') }}
      }
    </button>
  `,
})
export class NavegacionDePreferenciasComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly soloIconos = input(false);
}
