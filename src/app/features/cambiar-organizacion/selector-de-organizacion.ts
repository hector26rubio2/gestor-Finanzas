import { Component, computed, inject, signal } from '@angular/core';
import { ApiInvitation } from '@core/api/api-client';
import { I18nService } from '@core/i18n';
import { CambioDeOrganizacion } from '@core/session/cambio-de-organizacion.service';
import { AppStore } from '@core/state/store';
import { ConfirmDialogComponent } from '@ui/confirm-dialog';
import { IconComponent } from '@ui/icon/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import {
  HlmDropdownMenu,
  HlmDropdownMenuGroup,
  HlmDropdownMenuItem,
  HlmDropdownMenuLabel,
  HlmDropdownMenuRadio,
  HlmDropdownMenuRadioIndicator,
  HlmDropdownMenuSeparator,
  HlmDropdownMenuTrigger,
} from '@spartan-ng/helm/dropdown-menu';
import { InvitacionesPendientes } from './invitaciones.service';

@Component({
  selector: 'app-selector-de-organizacion',
  imports: [
    ConfirmDialogComponent,
    IconComponent,
    HlmButton,
    HlmDropdownMenu,
    HlmDropdownMenuGroup,
    HlmDropdownMenuItem,
    HlmDropdownMenuLabel,
    HlmDropdownMenuRadio,
    HlmDropdownMenuRadioIndicator,
    HlmDropdownMenuSeparator,
    HlmDropdownMenuTrigger,
  ],
  providers: [InvitacionesPendientes],
  templateUrl: './selector-de-organizacion.html',
})
export class SelectorDeOrganizacionComponent {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly cambio = inject(CambioDeOrganizacion);
  readonly invitaciones = inject(InvitacionesPendientes);
  readonly espacioActivo = computed(() => this.store.organization()?.name ?? this.i18n.t('shell.personal'));
  readonly desplegable = computed(() => this.store.organizations().length > 1 || this.invitaciones.lista().length > 0);
  readonly porRechazar = signal<ApiInvitation | null>(null);
  readonly aceptada = signal<ApiInvitation | null>(null);

  async aceptar(invitacion: ApiInvitation): Promise<void> {
    if (await this.invitaciones.aceptar(invitacion)) this.aceptada.set(invitacion);
  }

  async rechazar(): Promise<void> {
    const invitacion = this.porRechazar();
    this.porRechazar.set(null);
    if (invitacion) await this.invitaciones.rechazar(invitacion);
  }

  async cambiarALaAceptada(): Promise<void> {
    const invitacion = this.aceptada();
    this.aceptada.set(null);
    if (invitacion) await this.cambio.cambiar(invitacion.organizationId);
  }
}
