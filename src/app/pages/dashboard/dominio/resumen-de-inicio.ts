import { Injector, computed, inject, runInInjectionContext, signal } from '@angular/core';
import { AppStore, CAPABILITIES, Movement } from '@core/state';
import { I18nService } from '@core/i18n';
import { P } from '@core/modelo';
import { BudgetsStore, crearGastoPorCategoria, rangoDelMes } from '@features/budgets';
import {
  ClaseDeMovimiento,
  claseDeMovimiento,
  subtituloDeMovimiento,
  tipoDeMovimiento,
  signoVisibleDeMovimiento,
} from '@shared/movements';
import { filasDePresupuesto } from '@shared/presupuestos';
import { tasaDeAhorro as tasaDeAhorroDe } from '@shared/resumen-del-periodo';
import { PuntoDeFlujo } from '@shared/historia';
import { compactMoney } from '@shared/utils';
import { hayValoresNoNulos } from '@shared/graficas';
import { CategorySlice, Scale, TimelinePoint } from '@shared/tablero/dashboard.model';
import { ChartThemeService, lineasDeFlujo } from '@ui/chart';
import { TipoDeImporte, agruparPorDia } from '@ui/fila-movimiento';
import { ContextoDeGrafica, opcionDeCategoriasDelResumen } from './graficas-fijas';
import { tramosDirectos, tramosSemanales, variacionPorcentual } from './resumen-calculos';
import { visualesDelResumen } from './resumen-visuales';

const PRESUPUESTOS_VISIBLES = 5;
const MAXIMO_DE_RECIENTES = 15;

export interface FilaReciente {
  id: string;
  date: string;
  description: string;
  category: string;
  account: string;
  icon: string;
  color: string | null;
  tipo: TipoDeImporte;
  signo?: string;
  clase: ClaseDeMovimiento;
  subtitulo: string;
  categoriaConocida: boolean;
  importe: string;
  confirmado: boolean;
}

export interface FuenteDeResumen {
  escala: () => Scale;
  anchor: () => string;
  historial: () => readonly PuntoDeFlujo[];
  movements: () => readonly Movement[];
  timeline: () => readonly TimelinePoint[];
  categoryDistribution: () => readonly CategorySlice[];
  tasaDeAhorro: () => number | null;
  income: () => number;
  expense: () => number;
  net: () => number;
  periodoProvisional: () => boolean;
  periodoParcial: () => boolean;
  nadaQueMostrar: () => boolean;
  contextoDeGrafica: () => ContextoDeGrafica;
}

export class ResumenDeInicio {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly i18n = inject(I18nService);
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly inyector = inject(Injector);

  constructor(private readonly fuente: FuenteDeResumen) {}

  private readonly previo = computed(() => {
    const historial = this.fuente.historial();
    return historial.length > 1 ? historial[historial.length - 2] : null;
  });
  private readonly tasaPrevia = computed(() => {
    const previo = this.previo();
    const tasa = previo ? tasaDeAhorroDe(previo.income, previo.net) : null;
    return tasa === null ? null : Math.round(tasa);
  });
  readonly cambioDeLaTasa = computed(() => {
    const actual = this.fuente.tasaDeAhorro();
    const previa = this.tasaPrevia();
    return actual === null || previa === null ? null : variacionPorcentual(actual, previa);
  });
  readonly cambioDeIngresos = computed(() => variacionPorcentual(this.fuente.income(), this.previo()?.income ?? null));
  readonly cambioDeGastos = computed(() => variacionPorcentual(this.fuente.expense(), this.previo()?.expense ?? null));
  readonly cambioDelNeto = computed(() => variacionPorcentual(this.fuente.net(), this.previo()?.net ?? null));
  readonly serieDeIngresos = computed(() => this.fuente.historial().map((punto) => punto.income));
  readonly serieDeGastos = computed(() => this.fuente.historial().map((punto) => punto.expense));
  readonly serieDelNeto = computed(() => this.fuente.historial().map((punto) => punto.net));
  readonly pistaDeAhorro = computed(() => {
    const tasa = this.fuente.tasaDeAhorro();
    return `${this.i18n.t('summary.kpi.savings')}: ${tasa === null ? '—' : tasa + ' %'}`;
  });
  readonly verKpis = computed(() => ({
    ingresos: this.caps.allows(P.dashboard.kpi.ingresos),
    gastos: this.caps.allows(P.dashboard.kpi.gastos),
    balance: this.caps.allows(P.dashboard.kpi.balance),
  }));
  readonly visuales = computed(() => visualesDelResumen((permiso) => this.caps.allows(permiso)));
  readonly puedeVerTendencia = computed(() => this.caps.allows(P.dashboard.widget.tendencia));
  readonly cargandoSinDatos = computed(() => this.fuente.periodoProvisional());
  readonly periodoParcial = computed(() => !this.fuente.nadaQueMostrar() && this.fuente.periodoParcial());

  readonly tramos = computed(() => {
    const puntos = this.fuente.timeline();
    return this.fuente.escala() === 'month'
      ? tramosSemanales(puntos, (inicio, fin) => this.i18n.t('summary.flow.week', { start: inicio, end: fin }))
      : tramosDirectos(puntos);
  });
  readonly flujoConDatos = computed(() =>
    hayValoresNoNulos(this.tramos().flatMap((tramo) => [tramo.ingresos, tramo.gastos, tramo.saldo])),
  );
  readonly tendenciaConDatos = computed(() => hayValoresNoNulos(this.fuente.timeline().map((punto) => punto.expense)));
  readonly tituloDelFlujo = computed(() =>
    this.i18n.t(this.fuente.escala() === 'month' ? 'summary.flow.title' : 'summary.flow.titleDirect'),
  );
  readonly graficaDelFlujo = computed(() => {
    const tramos = this.tramos();
    return lineasDeFlujo(
      this.temaGrafica.palette(),
      {
        etiquetas: tramos.map((tramo) => tramo.etiqueta),
        ingresos: tramos.map((tramo) => tramo.ingresos),
        gastos: tramos.map((tramo) => tramo.gastos),
        saldo: tramos.map((tramo) => tramo.saldo),
        nombres: {
          ingresos: this.i18n.t('summary.kpi.income'),
          gastos: this.i18n.t('summary.kpi.expense'),
          saldo: this.i18n.t('summary.flow.balance'),
        },
      },
      (valor) => this.store.money(valor),
      (valor) => compactMoney(valor, this.store.preferences().locale),
    );
  });
  readonly graficaDeCategorias = computed(() =>
    opcionDeCategoriasDelResumen(this.fuente.contextoDeGrafica(), this.fuente.categoryDistribution()),
  );

  private almacenDePresupuestos?: BudgetsStore;
  private readonly gastoDelMes = signal<ReturnType<typeof crearGastoPorCategoria> | null>(null);
  get presupuestos(): BudgetsStore {
    return (this.almacenDePresupuestos ??= this.inyector.get(BudgetsStore));
  }
  private readonly mesDelPresupuesto = computed(() => rangoDelMes(this.fuente.anchor()));
  private readonly presupuestoEnMesActual = computed(
    () => this.store.hoy().slice(0, 7) === this.mesDelPresupuesto().start.slice(0, 7),
  );
  private readonly mesDelPresupuestoAlCorte = computed(() => {
    const mes = this.mesDelPresupuesto();
    return this.presupuestoEnMesActual() ? { ...mes, end: this.store.hoy() } : mes;
  });
  readonly puedeEditarPresupuestos = computed(() => this.caps.allows(P.cuentas.categorias.editar));
  readonly etiquetaDelMes = computed(() =>
    new Intl.DateTimeFormat(this.store.preferences().locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${this.mesDelPresupuesto().start}T12:00:00Z`)),
  );
  private readonly filasDePresupuestos = computed(() =>
    filasDePresupuesto({
      categorias: this.store.categories(),
      presupuestos: this.presupuestos.items(),
      gastoPorCategoria: this.gastoDelMes()?.gastoPorCategoria() ?? new Map(),
      monedaBase: this.store.baseCurrency(),
      usoVigente: this.presupuestoEnMesActual(),
    }).filter((fila) => fila.estado !== null),
  );
  readonly presupuestosParaTableta = this.filasDePresupuestos;
  readonly presupuestosVisibles = computed(() => this.filasDePresupuestos().slice(0, PRESUPUESTOS_VISIBLES));
  readonly presupuestosOcultos = computed(() => Math.max(0, this.filasDePresupuestos().length - PRESUPUESTOS_VISIBLES));
  readonly asegurarPresupuestos = (): void => {
    if (!this.visuales().presupuestos) return;
    if (!this.gastoDelMes()) {
      this.gastoDelMes.set(
        runInInjectionContext(this.inyector, () => crearGastoPorCategoria(this.mesDelPresupuestoAlCorte)),
      );
    }
    void this.presupuestos.asegurarCarga();
  };

  readonly puedeVerRecientes = computed(() => this.caps.allows(P.dashboard.tabla.ver));
  readonly puedeVerMovimientos = computed(() => this.caps.allows(P.movimientos.ver));
  readonly puedeAbrirDetalle = computed(() => this.caps.allows(P.dashboard.detalle.ver));
  readonly recientes = computed<FilaReciente[]>(() => {
    const categorias = new Map(this.store.categories().map((categoria) => [categoria.name, categoria]));
    return this.fuente
      .movements()
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, MAXIMO_DE_RECIENTES)
      .map((movimiento) => {
        const categoria = categorias.get(movimiento.category);
        return {
          id: movimiento.id,
          date: movimiento.date,
          description: movimiento.description,
          category: movimiento.category,
          account: this.store.account(movimiento.accountId)?.name ?? '',
          icon: categoria?.icon ?? 'tag',
          color: categoria?.color ?? null,
          tipo: tipoDeMovimiento(movimiento),
          signo: signoVisibleDeMovimiento(movimiento),
          clase: claseDeMovimiento(movimiento),
          subtitulo: subtituloDeMovimiento(
            movimiento,
            this.store.account(movimiento.accountId)?.name ?? '',
            categoria !== undefined,
          ),
          categoriaConocida: categoria !== undefined,
          importe: this.store.money(Math.abs(movimiento.amount)),
          confirmado: movimiento.status === 'confirmed',
        };
      });
  });
  readonly agruparRecientes = (filas: readonly FilaReciente[]) =>
    agruparPorDia(filas, this.store.hoy(), this.store.preferences().locale, {
      hoy: this.i18n.t('day.today'),
      ayer: this.i18n.t('day.yesterday'),
    });
  readonly fechaCorta = (fecha: string): string =>
    new Intl.DateTimeFormat(this.store.preferences().locale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${fecha}T12:00:00Z`));
  readonly abrirMovimiento = (id: string): void => {
    if (this.puedeAbrirDetalle()) this.store.inspect('movement', id);
  };
}
