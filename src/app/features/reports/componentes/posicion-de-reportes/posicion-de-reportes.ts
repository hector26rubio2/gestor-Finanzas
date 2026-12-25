import { Component, computed, inject } from '@angular/core';
import { HlmCard } from '@spartan-ng/helm/card';
import { AppStore } from '@core/state';
import { SaldoNoConfirmadoComponent } from '@shared/saldo-no-confirmado';
import { HEALTHY_UTILIZATION_PERCENT, creditCards } from '@features/accounts/dominio/card-insights';
import { ChartComponent, ChartThemeService } from '@ui/chart';
import { medidorDeUtilizacion } from '../../dominio/medidor-de-utilizacion';
import { ReportsFachada } from '../../reports.fachada';
import { ReporteComponent } from '../reporte/reporte';
import { actividadPorTarjeta, pagosDePrestamosDelPeriodo } from './actividad-por-tarjeta';

@Component({
  selector: 'fin-posicion-de-reportes',
  imports: [HlmCard, SaldoNoConfirmadoComponent, ReporteComponent, ChartComponent],
  templateUrl: './posicion-de-reportes.html',
  styleUrl: './posicion-de-reportes.css',
  host: { class: 'block min-w-0', 'data-slot': 'reportes-posicion' },
})
export class PosicionDeReportesComponent {
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = this.f.i18n;
  protected readonly hoy = computed(() => this.store.hoy());
  protected readonly fecha = computed(() =>
    new Intl.DateTimeFormat(this.store.preferences().locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
      new Date(this.hoy() + 'T12:00:00Z'),
    ),
  );

  protected readonly verDeuda = computed(() => this.f.can(this.f.P.reportes.deuda.ver));
  protected readonly verPatrimonio = computed(() => this.f.can(this.f.P.reportes.patrimonio.ver));
  protected readonly verTarjetas = computed(() => this.f.can(this.f.P.cuentas.ver));
  protected readonly confirmado = computed(() => this.store.saldos().confirmado);
  protected readonly monedaBase = this.store.baseCurrency;
  private readonly cuentas = computed(() => this.store.data().accounts);
  private readonly tarjetas = computed(() => creditCards(this.cuentas()));
  protected readonly deudaComparable = computed(() =>
    this.tarjetas().every((tarjeta) => !tarjeta.dualCurrency && tarjeta.currency === this.monedaBase()),
  );
  protected readonly medidorParcial = computed(() => {
    if (!this.confirmado() || !this.verTarjetas() || this.deudaComparable()) return null;
    const comparables = this.tarjetas().filter(
      (tarjeta) => !tarjeta.dualCurrency && tarjeta.currency === this.monedaBase(),
    );
    const cupo = comparables.reduce((total, tarjeta) => total + (tarjeta.limit ?? 0), 0);
    if (cupo <= 0) return null;
    return medidorDeUtilizacion(
      this.tema.palette(),
      (this.deudaEnBase() / cupo) * 100,
      this.i18n.t('reports.debtHealth.utilization.label'),
      HEALTHY_UTILIZATION_PERCENT,
    );
  });
  protected readonly patrimonioComparable = computed(
    () =>
      this.deudaComparable() &&
      this.f.prestamos() !== null &&
      !this.f.hayPrestamosEnOtraMoneda() &&
      this.cuentas().every((cuenta) => cuenta.currency === this.monedaBase()) &&
      this.store.data().investments.every((inversion) => inversion.currency === this.monedaBase()),
  );

  protected readonly inversionesSinValoracion = computed(() =>
    this.store
      .data()
      .investments.some((inversion) => inversion.currency === this.monedaBase() && inversion.sinValoracion),
  );
  protected readonly liquidosEnBase = computed(() =>
    this.cuentas()
      .filter((cuenta) => cuenta.type !== 'credit' && cuenta.currency === this.monedaBase())
      .reduce((total, cuenta) => total + this.store.balance(cuenta), 0),
  );
  protected readonly deudaEnBase = computed(() =>
    this.tarjetas()
      .filter((tarjeta) => !tarjeta.dualCurrency && tarjeta.currency === this.monedaBase())
      .reduce((total, tarjeta) => total + this.store.deudaDe(tarjeta), 0),
  );

  protected readonly neto = this.f.patrimonioNeto;
  protected readonly rango = this.f.rangoDelReporte;
  private readonly movimientosDelPeriodo = computed(() => {
    if (
      !this.verDeuda() ||
      !this.verTarjetas() ||
      !this.f.can(this.f.P.movimientos.ver) ||
      !this.f.coberturaCompleta()
    ) {
      return null;
    }
    return this.f.reportApiMovements();
  });
  protected readonly actividad = computed(() => {
    const movimientos = this.movimientosDelPeriodo();
    return movimientos ? actividadPorTarjeta(movimientos, this.rango(), this.monedaBase()) : null;
  });
  protected readonly pagosPrestamos = computed(() => {
    const movimientos = this.movimientosDelPeriodo();
    return movimientos ? pagosDePrestamosDelPeriodo(movimientos, this.rango(), this.monedaBase()) : null;
  });

  protected readonly tarjetasEnTabla = computed(() =>
    this.verTarjetas()
      ? this.tarjetas().map((tarjeta) => {
          const deuda =
            this.confirmado() && !tarjeta.dualCurrency && tarjeta.currency === this.monedaBase()
              ? this.store.deudaDe(tarjeta)
              : null;
          const cupo = tarjeta.limit !== undefined && tarjeta.limit > 0 ? tarjeta.limit : null;
          const porTarjeta = this.actividad();
          const actividad = porTarjeta?.get(tarjeta.id);
          return {
            compras: porTarjeta && actividad !== null ? (actividad?.compras ?? 0) : null,
            pagos: porTarjeta && actividad !== null ? (actividad?.pagos ?? 0) : null,
            id: tarjeta.id,
            nombre: tarjeta.name,
            moneda: tarjeta.currency,
            deuda,
            cupo,
            uso: deuda !== null && cupo !== null ? (deuda / cupo) * 100 : null,
          };
        })
      : [],
  );

  protected readonly composicion = computed(() => {
    const partes = [
      { etiqueta: 'reports.netWorth.liquidAssets.label', valor: this.f.disponible(), tipo: 'liquidos' },
      { etiqueta: 'reports.netWorth.investments.label', valor: this.f.investmentValue(), tipo: 'inversion' },
      { etiqueta: 'reports.netWorth.owedToMe.label', valor: this.f.prestamos()?.porCobrar ?? 0, tipo: 'liquidos' },
      { etiqueta: 'reports.netWorth.cardDebt.label', valor: this.f.deudaTotal(), tipo: 'deuda' },
      { etiqueta: 'reports.netWorth.loans.label', valor: this.f.prestamos()?.porPagar ?? 0, tipo: 'deuda' },
    ];
    const mayor = Math.max(...partes.map((parte) => Math.abs(parte.valor)));
    return partes.map((parte) => ({ ...parte, porcentaje: mayor > 0 ? (Math.abs(parte.valor) / mayor) * 100 : 0 }));
  });

  protected importe(valor: number | null, moneda = this.monedaBase()): string {
    return valor === null ? this.f.sinDato : this.store.money(valor, moneda);
  }

  protected porcentaje(valor: number | null): string {
    if (valor === null) return this.f.sinDato;
    return new Intl.NumberFormat(this.store.preferences().locale, {
      style: 'percent',
      maximumFractionDigits: 1,
    }).format(valor / 100);
  }
}
