import { effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiWritesBus, FinanceApiClient } from '@core/api';
import { I18nService } from '@core/i18n';
import { toMovement } from '@core/modelo';
import type { Account, Movement } from '@core/state';
import { AppStore } from '@core/state';

export const CANTIDAD_DE_RECIENTES = 8;

export class RecientesDeCuenta {
  private readonly api = inject(FinanceApiClient);
  private readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  private readonly escrituras = inject(ApiWritesBus);

  constructor(private readonly cuenta: () => Account | undefined) {}

  readonly movimientos = signal<readonly Movement[]>([]);
  readonly cargando = signal(false);
  readonly error = signal(false);
  private solicitud = 0;

  reintentar(): void {
    const cuenta = this.cuenta();
    if (cuenta) void this.cargar(cuenta);
  }

  private readonly traer = effect(() => {
    const cuenta = this.cuenta();
    this.escrituras.version();
    if (!cuenta) {
      this.solicitud++;
      this.movimientos.set([]);
      this.error.set(false);
      this.cargando.set(false);
      return;
    }
    untracked(() => {
      void this.cargar(cuenta);
    });
  });

  private async cargar(cuenta: Account): Promise<void> {
    const solicitud = ++this.solicitud;
    const vigente = () => solicitud === this.solicitud && this.cuenta()?.id === cuenta.id;
    this.error.set(false);
    this.cargando.set(true);
    try {
      const pagina = await firstValueFrom(
        this.api.movements({
          page: 1,
          pageSize: CANTIDAD_DE_RECIENTES,
          filter: cuenta.type === 'credit' ? { cards: [cuenta.id] } : { accounts: [cuenta.id] },
        }),
      );
      if (!vigente()) return;
      const catalogo = this.store.kindCatalog();
      this.movimientos.set(pagina.items.map((item) => toMovement(this.i18n, catalogo, item)));
    } catch {
      if (vigente()) {
        this.movimientos.set([]);
        this.error.set(true);
      }
    } finally {
      if (vigente()) this.cargando.set(false);
    }
  }
}
