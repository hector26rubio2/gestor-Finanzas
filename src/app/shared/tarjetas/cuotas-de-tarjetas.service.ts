import { Injectable, computed, inject } from '@angular/core';
import { from } from 'rxjs';
import { FinanceApiClient } from '@core/api';
import { type Compromiso, CompromisosService } from '@core/compromisos';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { AppStore, crearRecursoRemoto } from '@core/state';
import { cuotasSegunMovimientos } from './cuotas-por-mes';
import { traerMovimientosDeTarjetas } from './movimientos-de-tarjeta';

const MESES_DE_CUOTAS = 12;

function mesesEntre(desde: string, hasta: string): number {
  const [anio, mes] = desde.split('-').map(Number);
  const [anioFinal, mesFinal] = hasta.split('-').map(Number);
  return (anioFinal - anio) * 12 + mesFinal - mes;
}

const esPagoConDeuda = (compromiso: Compromiso) => compromiso.tipo === 'pago-tarjeta' && compromiso.monto !== null;

@Injectable({ providedIn: 'root' })
export class CuotasDeTarjetas {
  private readonly store = inject(AppStore);
  private readonly api = inject(FinanceApiClient);
  private readonly i18n = inject(I18nService);
  private readonly compromisos = inject(CompromisosService);

  private readonly tarjetas = computed(() => this.store.data().accounts.filter((cuenta) => cuenta.type === 'credit'));
  private readonly movimientos = crearRecursoRemoto({
    permiso: P.movimientos.ver,
    dependencia: () => [...this.tarjetas().map((tarjeta) => tarjeta.id), this.store.kindCatalog().size].join(),
    cargar: () =>
      from(
        traerMovimientosDeTarjetas(
          this.api,
          this.i18n,
          this.store.kindCatalog(),
          this.tarjetas().map((tarjeta) => tarjeta.id),
        ),
      ),
  });

  readonly porTarjeta = computed(
    () =>
      new Map(
        this.tarjetas().map((tarjeta) => [
          tarjeta.id,
          cuotasSegunMovimientos(
            tarjeta,
            this.movimientos.valor() ?? [],
            this.store.hoy(),
            this.store.deudaDe(tarjeta),
            MESES_DE_CUOTAS,
          ),
        ]),
      ),
  );
  private readonly proximoPago = computed(() => {
    const fechas = new Map<string, string>();
    for (const { origenId, fecha } of this.compromisos.todos().filter(esPagoConDeuda))
      if (fecha < (fechas.get(origenId) ?? '9999')) fechas.set(origenId, fecha);
    return fechas;
  });

  readonly solicitar = this.movimientos.solicitar;

  conCuotaDelMes(compromiso: Compromiso): Compromiso {
    if (!esPagoConDeuda(compromiso)) return compromiso;
    const cuotas = this.porTarjeta().get(compromiso.origenId);
    const proximo = this.proximoPago().get(compromiso.origenId);
    if (!cuotas || !proximo) return compromiso;
    const cuota = cuotas[mesesEntre(proximo, compromiso.fecha)];
    return { ...compromiso, monto: cuota ? Math.min(cuota, compromiso.monto!) : null };
  }
}
