import { Component, inject, input } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInput } from '@spartan-ng/helm/input';
import { FormsModule } from '@angular/forms';
import { FieldComponent } from '@ui/field';
import { UiSelectComponent } from '@ui/select';
import { ZonaDeCargaComponent } from '@ui/zona-de-carga';
import { IconComponent } from '@ui/icon';
import { PreferencesFachada } from '../../preferences.fachada';
import { TARJETA_PLANA } from '@ui/tarjeta-plana';

@Component({
  selector: 'app-seccion-de-miembros',
  imports: [
    HlmCard,
    HlmButton,
    HlmInput,
    FormsModule,
    FieldComponent,
    UiSelectComponent,
    ZonaDeCargaComponent,
    IconComponent,
  ],
  host: { class: '@container block min-w-0', 'data-slot': 'seccion-de-miembros' },
  template: `
    <article
      hlmCard
      [class]="plano() ? tarjetaPlana : 'gap-3 p-5'"
      [attr.data-tour]="plano() ? 'preferencias-miembros' : null"
    >
      @if (!plano()) {
        <header>
          <h2 data-tour="preferencias-miembros" class="text-base font-semibold">
            {{ fachada.i18n.t('preferences.members.title') }}
          </h2>
          <p class="text-xs text-muted-foreground">{{ fachada.i18n.t('preferences.members.description') }}</p>
        </header>
      } @else {
        <p class="text-sm text-muted-foreground">{{ fachada.i18n.t('preferences.members.description') }}</p>
      }
      <fin-zona-de-carga
        tipo="lista"
        [filas]="3"
        [cargando]="fachada.cargandoMiembros()"
        [hayDatos]="fachada.miembros().length > 0"
      >
        <ul class="grid divide-y divide-border" [class]="plano() ? '' : 'rounded-xl border border-border'">
          @for (miembro of fachada.miembros(); track miembro.membershipId) {
            <li class="flex items-center justify-between gap-3.5 py-3" [class]="plano() ? 'min-h-14' : 'px-3.5'">
              <span class="grid min-w-0">
                <b>{{ miembro.displayName }}</b>
                <small class="text-muted-foreground [overflow-wrap:anywhere]"
                  >{{ miembro.email }} ·
                  {{ miembro.roles.join(', ') || fachada.i18n.t('preferences.members.noRole') }}</small
                >
              </span>
              <em
                class="text-xs whitespace-nowrap not-italic"
                [class]="miembro.status === 'Invited' ? 'font-semibold text-warning' : 'text-muted-foreground'"
              >
                {{
                  miembro.status === 'Invited'
                    ? fachada.i18n.t('preferences.members.status.invited')
                    : fachada.i18n.t('preferences.members.status.active')
                }}
              </em>
            </li>
          }
        </ul>
        <p finVacio class="text-sm text-muted-foreground">{{ fachada.i18n.t('preferences.members.empty') }}</p>
      </fin-zona-de-carga>
      @if (fachada.can(fachada.P.organizacion.miembros.crear)) {
        <form
          id="formulario-de-invitacion"
          class="grid grid-cols-1 items-end gap-2.5 @min-[480px]:grid-cols-2 @min-[720px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]"
          (submit)="fachada.invitar($event)"
        >
          <fin-field data-tour="preferencias-invitar-correo" [label]="fachada.i18n.t('preferences.invite.emailLabel')">
            <input
              hlmInput
              name="email"
              type="email"
              inputmode="email"
              autocomplete="email"
              [(ngModel)]="fachada.correoInvitado"
              [placeholder]="fachada.i18n.t('preferences.invite.emailPlaceholder')"
              required
            />
          </fin-field>
          <fin-field [label]="fachada.i18n.t('preferences.invite.nameLabel')">
            <input
              hlmInput
              name="nombre"
              [(ngModel)]="fachada.nombreInvitado"
              autocomplete="name"
              [placeholder]="fachada.i18n.t('preferences.invite.namePlaceholder')"
            />
          </fin-field>
          <fin-field data-tour="preferencias-invitar-rol" [label]="fachada.i18n.t('preferences.invite.roleLabel')">
            <fin-select
              name="rol"
              [(ngModel)]="fachada.rolInvitado"
              [options]="fachada.roleOptions()"
              [ariaLabel]="fachada.i18n.t('preferences.invite.roleAriaLabel')"
            />
          </fin-field>
          @if (!plano()) {
            <button hlmBtn type="submit" [disabled]="!fachada.rolesDisponibles().length">
              <fin-icon name="check" /> {{ fachada.i18n.t('preferences.invite.submitButton') }}
            </button>
          }
        </form>
        @if (fachada.errorDeInvitacion()) {
          <p class="text-xs text-destructive" role="alert">{{ fachada.errorDeInvitacion() }}</p>
        }
      }
    </article>
  `,
})
export class SeccionDeMiembrosComponent {
  protected readonly fachada = inject(PreferencesFachada);
  readonly plano = input(false);
  protected readonly tarjetaPlana = TARJETA_PLANA;
}
