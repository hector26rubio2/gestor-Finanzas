import { Injectable, effect, inject, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiWritesBus } from '@core/api/api-writes';
import { FinanceApiClient } from '@core/api/api-client';
import { AppStore } from '@core/state/store';
import { mapaDesdeTablero } from '@core/saldos';
import { todayIso } from '@core/utils/dates';

const ESPERA_MS = 300;
const ESPERA_DE_REINTENTO_MS = 5000;
const REINTENTOS = 3;

@Injectable({ providedIn: 'root' })
export class SaldosService {
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly escrituras = inject(ApiWritesBus);
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private versionVista: number | null = null;
  private solicitud = 0;

  constructor() {
    effect(() => {
      const version = this.escrituras.version();
      if (this.store.remoteState() !== 'ready') {
        this.solicitud++;
        if (this.temporizador) clearTimeout(this.temporizador);
        this.versionVista = null;
        return;
      }
      if (this.versionVista === null || version === this.versionVista) {
        this.versionVista = version;
        return;
      }
      this.versionVista = version;
      untracked(() => this.programar());
    });
  }

  private programar(espera = ESPERA_MS, reintentos = REINTENTOS): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.refrescar(reintentos);
    }, espera);
  }

  async refrescar(reintentos = REINTENTOS): Promise<void> {
    const hoy = todayIso();
    const numero = ++this.solicitud;
    const organizacion = this.store.organization()?.id;
    const vigente = () =>
      numero === this.solicitud &&
      organizacion === this.store.organization()?.id &&
      this.store.remoteState() === 'ready';
    try {
      const tablero = await firstValueFrom(this.api.dashboard(hoy, hoy));
      if (!vigente()) return;
      this.store.saldosDelServidor.set(mapaDesdeTablero(tablero));
      this.store.saldosNoConfirmados.set(false);
    } catch {
      if (!vigente()) return;
      this.store.saldosNoConfirmados.set(true);
      if (reintentos > 0) this.programar(ESPERA_DE_REINTENTO_MS, reintentos - 1);
    }
  }
}
