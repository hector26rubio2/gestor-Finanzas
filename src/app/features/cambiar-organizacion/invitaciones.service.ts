import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiInvitation, ApiRequestError, FinanceApiClient } from '@core/api/api-client';
import { I18nService } from '@core/i18n/i18n.service';
import { AppStore } from '@core/state/store';

const INTERVALO_MINIMO_AL_ENFOCAR_MS = 60_000;

@Injectable()
export class InvitacionesPendientes {
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private ultimaLectura = 0;

  readonly lista = signal<readonly ApiInvitation[]>([]);
  readonly respondiendo = signal(false);

  constructor() {
    effect(() => {
      const organizacion = this.store.organization()?.id;
      if (organizacion) untracked(() => void this.leer());
    });
    const alEnfocar = () => {
      if (Date.now() - this.ultimaLectura >= INTERVALO_MINIMO_AL_ENFOCAR_MS) void this.leer();
    };
    window.addEventListener('focus', alEnfocar);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('focus', alEnfocar));
  }

  async aceptar(invitacion: ApiInvitation): Promise<boolean> {
    return this.responder(invitacion, async () => {
      const sesion = await firstValueFrom(this.api.acceptInvitation(invitacion.organizationId));
      this.store.organizations.set(sesion.organizations.map(({ id, name }) => ({ id, name })));
    });
  }

  async rechazar(invitacion: ApiInvitation): Promise<boolean> {
    return this.responder(invitacion, () => firstValueFrom(this.api.rejectInvitation(invitacion.organizationId)));
  }

  private async responder(invitacion: ApiInvitation, enviar: () => Promise<unknown>): Promise<boolean> {
    if (this.respondiendo()) return false;
    this.respondiendo.set(true);
    try {
      await enviar();
      this.lista.update((actual) => actual.filter((otra) => otra.organizationId !== invitacion.organizationId));
      return true;
    } catch (error) {
      this.store.toast.set(this.i18n.t(this.claveDelFallo(error)));
      await this.leer();
      return false;
    } finally {
      this.respondiendo.set(false);
    }
  }

  private claveDelFallo(error: unknown): string {
    return error instanceof ApiRequestError && error.status === 404
      ? 'shell.invitations.unavailable'
      : 'shell.invitations.error';
  }

  private async leer(): Promise<void> {
    this.ultimaLectura = Date.now();
    try {
      const pendientes = await firstValueFrom(this.api.pendingInvitations());
      this.lista.set(Array.isArray(pendientes) ? pendientes : []);
    } catch {
      return;
    }
  }
}
