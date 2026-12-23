import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FinanceApiClient } from '@core/api';
import { OrganizacionDeLaSesion } from '@core/http/organizacion-de-la-sesion';
import { ApiRequestError } from '@core/http/api-http-client';
import { P } from '@core/modelo/permissions';
import { BloqueoDeSesion } from '@core/session/bloqueo-de-sesion';
import { AppStore, CAPABILITIES, FEATURES } from '@core/state';
import { todayIso } from '@core/utils/dates';
import {
  type AlmacenBorradoresOffline,
  type PuertoSyncOffline,
  type ResultadoSync,
  conBloqueoDeBorrador,
  confirmarSincronizacionDesdeBootstrap,
  sincronizarBorrador,
} from './sincronizacion-offline';

/** Adaptador HTTP de la cola. No registra ninguna cola de forma automática.
 * El almacenamiento cifrado, al integrarse, decide si hay una bóveda desbloqueada. */
@Injectable({ providedIn: 'root' })
export class SincronizacionOffline {
  private readonly api = inject(FinanceApiClient);
  private readonly organizacion = inject(OrganizacionDeLaSesion);
  private readonly bloqueo = inject(BloqueoDeSesion);
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly flags = inject(FEATURES);
  private readonly ocupados = signal<ReadonlySet<string>>(new Set());
  readonly sincronizando = this.ocupados.asReadonly();

  private enLinea(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      !this.bloqueo.sincronizar() &&
      this.store.remoteState() === 'ready' &&
      !!this.store.user() &&
      !!this.store.organization() &&
      this.caps.allows(P.movimientos.crear) &&
      this.caps.allows(P.cuentas.ver) &&
      this.flags.enabled('offline.sync') &&
      this.flags.enabled('movements') &&
      this.flags.enabled('accounts') &&
      this.organizacion.actual === this.store.organization()?.id
    );
  }

  confirmarParaBoveda() {
    return this.puerto().confirmar();
  }

  private puerto(): PuertoSyncOffline {
    return {
      enLinea: () => this.enLinea(),
      ahora: () => Date.now(),
      hoy: () => todayIso(),
      exclusivo: conBloqueoDeBorrador,
      confirmar: async () => {
        if (!this.enLinea()) return null;
        const org = this.organizacion.actual;
        const version = this.organizacion.version;
        const usuario = this.store.user()?.id;
        const boot = await firstValueFrom(this.api.bootstrap(todayIso(), true));
        const confirmado = await confirmarSincronizacionDesdeBootstrap(boot);
        if (
          !this.enLinea() ||
          this.organizacion.version !== version ||
          confirmado?.organizationId !== org ||
          confirmado?.userId !== usuario ||
          this.store.user()?.id !== usuario
        )
          return null;
        return confirmado;
      },
      enviar: async (cuerpo, esperado) => {
        if (!this.enLinea() || this.organizacion.actual !== esperado.organizationId) {
          throw new ApiRequestError(409, { code: 'authentication.session_changed' });
        }
        return await firstValueFrom(this.api.syncMovement(cuerpo, esperado));
      },
    };
  }

  async reintentar(id: string, almacen: AlmacenBorradoresOffline): Promise<ResultadoSync> {
    if (this.ocupados().has(id)) return 'ocupado';
    if (typeof navigator !== 'undefined' && navigator.onLine && !this.enLinea()) return 'bloqueado';
    this.ocupados.update((ids) => new Set([...ids, id]));
    try {
      const resultado = await sincronizarBorrador(id, almacen, this.puerto());
      if (resultado === 'confirmado' && this.enLinea()) this.store.invalidarListadoDeMovimientos();
      return resultado;
    } finally {
      this.ocupados.update((ids) => new Set([...ids].filter((otro) => otro !== id)));
    }
  }
}
