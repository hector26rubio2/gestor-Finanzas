import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Router } from '@angular/router';
import { FinanceApiClient } from '@core/api/api-client';
import { I18nService } from '@core/i18n/i18n.service';
import { AppStore } from '@core/state/store';
import { GuardadosPendientes } from './guardados-pendientes';
import { IR_AL_INICIO, seccionTrasCambiarOrganizacion } from './ir-al-inicio';
import { RemoteBootstrap } from './remote-bootstrap';

const CLAVE_DE_AVISO = 'finanzas.organizacion';

@Injectable({ providedIn: 'root' })
export class CambioDeOrganizacion {
  private readonly api = inject(FinanceApiClient);
  private readonly store = inject(AppStore);
  private readonly i18n = inject(I18nService);
  private readonly arranque = inject(RemoteBootstrap);
  private readonly pendientes = inject(GuardadosPendientes);
  private readonly irAlInicio = inject(IR_AL_INICIO);
  private readonly router = inject(Router);

  readonly cambiando = signal(false);

  constructor() {
    const alCambiarEnOtraPestana = (evento: StorageEvent) => {
      if (evento.key === CLAVE_DE_AVISO) this.recargarSeccion();
    };
    window.addEventListener('storage', alCambiarEnOtraPestana);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', alCambiarEnOtraPestana));
  }

  async cambiar(organizationId: string): Promise<void> {
    if (this.cambiando() || organizationId === this.store.organization()?.id) return;
    this.cambiando.set(true);
    try {
      await this.pendientes.terminar();
      await firstValueFrom(this.api.switchOrganization(organizationId));
    } catch {
      this.cambiando.set(false);
      this.store.toast.set(this.i18n.t('shell.organization.error'));
      void this.arranque.pollSession();
      return;
    }
    this.avisarAOtrasPestanas(organizationId);
    this.recargarSeccion();
  }

  private recargarSeccion(): void {
    this.irAlInicio(seccionTrasCambiarOrganizacion(this.router.url));
  }

  private avisarAOtrasPestanas(organizationId: string): void {
    try {
      localStorage.setItem(CLAVE_DE_AVISO, `${organizationId}:${Date.now()}`);
    } catch {
      return;
    }
  }
}
