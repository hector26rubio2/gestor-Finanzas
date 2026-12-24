import { ChangeDetectionStrategy, Component, Injector, computed, effect, inject, input, signal } from '@angular/core';
import { ApiWritesBus, BudgetsApi, type ApiBudget } from '@core/api';
import { HlmCard } from '@spartan-ng/helm/card';
import { HlmButton } from '@spartan-ng/helm/button';
import { P } from '@core/modelo';
import { AppStore } from '@core/state';
import { baseCurrency, parseMoney } from '@core/utils/money';
import { fechaCompleta } from '@shared/utils/fecha-corta';
import { ReportsFachada } from '../../reports.fachada';
import { conciliarGastoPresupuestal, separarFlujosDelPeriodo } from './lectura-financiera';

type LecturaDePresupuesto =
  | { readonly clave: string; readonly estado: 'cargando' | 'error' }
  | { readonly clave: string; readonly estado: 'listo'; readonly presupuestos: readonly ApiBudget[] };

@Component({
  selector: 'fin-lectura-financiera-de-reportes',
  imports: [HlmButton, HlmCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lectura-financiera-de-reportes.html',
  styleUrl: './lectura-financiera-de-reportes.scss',
})
export class LecturaFinancieraDeReportesComponent {
  protected fechaVisible(iso: string): string {
    return fechaCompleta(iso, this.store.preferences().locale);
  }
  readonly colapsable = input(false);
  readonly inicioPlegado = input(false);
  protected readonly f = inject(ReportsFachada);
  private readonly store = inject(AppStore);
  private readonly injector = inject(Injector);
  private readonly presupuesto = signal<LecturaDePresupuesto | null>(null);
  private readonly intento = signal(0);
  protected readonly puedeVerPresupuesto = computed(() => this.f.can(P.cuentas.categorias.listar));
  protected readonly puedeVerResultadoYCaja = computed(() => this.f.can(P.reportes.comparativo.ver));
  protected readonly puedeVerDeuda = computed(() => this.f.can(P.reportes.deuda.ver));
  protected readonly puedeVerInversion = computed(() => this.f.can(P.reportes.patrimonio.ver));
  protected readonly mes = computed(() => this.f.mesDeCorte());

  protected readonly presupuestoAplica = computed(() => !this.f.esHistorico() && this.f.reportPeriod() === '1');
  protected readonly gastosHistoricos = computed(() =>
    this.f.can(P.reportes.categorias.ver) && !this.f.parcial() && !this.f.errorDeCarga() && !this.f.cargando()
      ? this.f.reportCategories()
      : null,
  );
  private readonly contexto = computed(() => {
    if (!this.puedeVerPresupuesto() || !this.presupuestoAplica() || this.store.remoteState() !== 'ready') return null;
    const usuario = this.store.user()?.id;
    const organizacion = this.store.organization()?.id;
    return usuario && organizacion ? JSON.stringify([usuario, organizacion, this.mes()]) : null;
  });
  private readonly version = computed(() => (this.contexto() ? this.injector.get(ApiWritesBus).version() : null));
  protected readonly lectura = computed(() => {
    const estado = this.presupuesto();
    return estado && estado.clave === this.contexto() ? estado : null;
  });
  private readonly movimientos = computed(() => this.f.reportApiMovements?.() ?? null);
  protected readonly flujos = computed(() => {
    const movimientos = this.movimientos();
    return movimientos ? separarFlujosDelPeriodo(movimientos, baseCurrency()) : null;
  });
  protected readonly resumenPresupuestal = computed(() => {
    const lectura = this.lectura();
    if (!this.presupuestoAplica() || lectura?.estado !== 'listo') return [];
    const porMoneda = new Map<string, { moneda: string; limite: number; gasto: number; categorias: number }>();
    for (const presupuesto of lectura.presupuestos) {
      const moneda = presupuesto.monthlyLimit.currency;
      if (moneda !== presupuesto.usage.usage.currency) continue;
      const limite = parseMoney(presupuesto.monthlyLimit);
      const gasto = parseMoney(presupuesto.usage.usage);
      if (!Number.isFinite(limite) || !Number.isFinite(gasto)) continue;
      const suma = porMoneda.get(moneda) ?? { moneda, limite: 0, gasto: 0, categorias: 0 };
      porMoneda.set(moneda, {
        moneda,
        limite: suma.limite + limite,
        gasto: suma.gasto + gasto,
        categorias: suma.categorias + 1,
      });
    }
    return [...porMoneda.values()];
  });
  protected readonly categorias = computed(() => {
    const lectura = this.lectura();
    if (lectura?.estado !== 'listo') return [];
    const movimientos = this.f.can(P.movimientos.ver) ? this.movimientos() : null;
    return lectura.presupuestos.map((p) => {
      const limite = p.monthlyLimit;
      const gasto = p.usage.usage;
      return {
        id: p.id,
        nombre: p.category.name,
        limite: this.formatear(parseMoney(limite), limite.currency),
        gasto: this.formatear(parseMoney(gasto), gasto.currency),
        saldo:
          limite.currency === gasto.currency
            ? this.formatear(parseMoney(limite) - parseMoney(gasto), gasto.currency)
            : null,
        moneda: gasto.currency,
        uso:
          limite.currency === gasto.currency && parseMoney(limite) > 0 ? parseMoney(gasto) / parseMoney(limite) : null,
        detalle: movimientos ? conciliarGastoPresupuestal(p, this.mes(), movimientos) : null,
      };
    });
  });

  constructor() {
    effect((onCleanup) => {
      const clave = this.contexto();
      this.intento();
      this.version();
      if (!clave) {
        this.presupuesto.set(null);
        return;
      }
      this.presupuesto.set({ clave, estado: 'cargando' });
      let vigente = true;
      const peticion = this.injector
        .get(BudgetsApi)
        .budgets()
        .subscribe({
          next: (presupuestos) => {
            if (vigente && clave === this.contexto()) this.presupuesto.set({ clave, estado: 'listo', presupuestos });
          },
          error: () => {
            if (vigente && clave === this.contexto()) this.presupuesto.set({ clave, estado: 'error' });
          },
        });
      onCleanup(() => {
        vigente = false;
        peticion.unsubscribe();
      });
    });
  }

  protected proporcionDeEntradas(entradas: number, salidas: number): number | null {
    const total = entradas + salidas;
    return Number.isFinite(total) && entradas >= 0 && salidas >= 0 && total > 0 ? (100 * entradas) / total : null;
  }
  protected reintentar(): void {
    this.intento.update((valor) => valor + 1);
  }

  protected formatear(importe: number, moneda: string): string {
    return moneda === baseCurrency() ? this.f.dinero(importe) : this.store.money(importe, moneda);
  }
}
