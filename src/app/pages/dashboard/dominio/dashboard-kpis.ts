import { computed, inject, signal } from '@angular/core';
import { AppStore, CAPABILITIES, Movement, esEconomico } from '@core/state';
import { I18nService } from '@core/i18n';
import type { ResumenDelPeriodo } from '@shared/resumen-del-periodo';
import { PuntoDeFlujo, variacion } from '@shared/historia';
import { P } from '@core/modelo';
import { sumBy } from '@core/utils';
import { SIN_DATO } from '@shared/utils';
import { IconName } from '@ui/icon';
import { UiOption } from '@ui/select';
import { CategorySlice, Dimension, KpiFormula, Measure } from '@shared/tablero/dashboard.model';
import { DashboardVisuals } from './dashboard-visuals';
import { DashboardLayoutService, KpiDefinition, KpiFilter } from '@shared/tablero/dashboard-layout.service';
import { KpiRanges, RANGOS_POR_DEFECTO, estadoDe } from '@shared/tablero/kpi-ranges';
import { CUSTOM_KPI_PREFIX, KPI_CREADO_PREFIX } from '../kpis/kpi-strip/kpi-strip';
import {
  enPorcentaje,
  gastoFiltrado,
  valorDeKpiEnPunto,
  valorDeKpiSobre,
  diasDelRango,
  iconoDeKpi,
  kpisSembrados,
  opcionesDeFormulasDerivadas,
  subirEsBueno,
  tonoDeKpi,
} from './kpi-formulas';

const FORMULAS_FILTRABLES: readonly KpiFormula[] = [
  'amount',
  'income',
  'expense',
  'count',
  'average',
  'savingsRate',
  'expenseShare',
  'dailyExpense',
  'dailyIncome',
];

const DIMENSIONES_DE_FILTRO: readonly Dimension[] = [
  'category',
  'account',
  'kind',
  'person',
  'recurring',
  'installments',
];

const claveDeKpi = (formula: KpiFormula, filtro?: KpiFilter) =>
  filtro ? `${formula}|${filtro.dimension}|${filtro.value}` : formula;

const FORMULAS_DE_FOTO: readonly KpiFormula[] = [
  'liquidityMonths',
  'debtToIncome',
  'daysToDeplete',
  'avgPaymentDelay',
  'creditUtilization',
  'mostUsedCard',
];

export interface FuenteDeIndicadores {
  range: () => { start: string; end: string };
  historial: () => readonly PuntoDeFlujo[];
  historiaEtiqueta: () => string;
  movements: () => readonly Movement[];
  categoryDistribution: () => readonly CategorySlice[];
  income: () => number;
  expense: () => number;
  resumen: () => ResumenDelPeriodo;
  measureOptions: () => readonly UiOption[];
}

export class DashboardKpis {
  private readonly store = inject(AppStore);
  private readonly caps = inject(CAPABILITIES);
  private readonly i18n = inject(I18nService);
  private readonly kpiLayout = inject(DashboardLayoutService);

  constructor(
    private readonly fuente: FuenteDeIndicadores,
    private readonly graficas: DashboardVisuals,
  ) {}

  rangosDe(id: string, formula: KpiFormula): KpiRanges | null {
    const guardados = this.kpiLayout.ranges();
    if (id in guardados) return guardados[id];
    return RANGOS_POR_DEFECTO[formula] ?? null;
  }

  variacion(serie: readonly number[]): number | null {
    return variacion(serie);
  }

  private readonly kpisSembrados = kpisSembrados((key) => this.i18n.t(key));
  readonly customKpis = computed(() => this.kpiLayout.definitions() ?? this.kpisSembrados);
  readonly kpiCreatorOpen = signal(false);
  newKpiLabel = '';
  newKpiFormula: KpiFormula = 'income';
  readonly newKpiDimension = signal<Dimension | 'none'>('none');
  newKpiFilterValue = '';
  readonly filterDimensionOptions = computed<readonly UiOption[]>(() => [
    { value: 'none', label: this.i18n.t('dashboard.kpiForm.filter.none') },
    ...DIMENSIONES_DE_FILTRO.map((dimension) => ({
      value: dimension,
      label: this.i18n.t(`dashboard.dimension.${dimension}`),
    })),
  ]);
  readonly filterValueOptions = computed<readonly UiOption[]>(() => {
    const dimension = this.newKpiDimension();
    if (dimension === 'none') return [];
    const valores = new Set(this.fuente.movements().map((m) => this.graficas.dimensionKey(m, dimension).label));
    return [...valores].sort((a, b) => a.localeCompare(b)).map((valor) => ({ value: valor, label: valor }));
  });
  readonly usedKpiKeys = computed(
    () =>
      new Set(
        this.customKpis()
          .filter((kpi) => kpi.filter)
          .map((kpi) => claveDeKpi(kpi.formula, kpi.filter)),
      ),
  );
  readonly filterableFormulaOptions = computed<readonly UiOption[]>(() => {
    const dimension = this.newKpiDimension();
    const valor = this.newKpiFilterValue;
    return this.kpiFormulaOptions().filter(
      (opcion) =>
        FORMULAS_FILTRABLES.includes(opcion.value as KpiFormula) &&
        (dimension === 'none' ||
          !valor ||
          !this.usedKpiKeys().has(claveDeKpi(opcion.value as KpiFormula, { dimension, value: valor }))),
    );
  });
  readonly creatorFormulaOptions = computed<readonly UiOption[]>(() =>
    this.newKpiDimension() === 'none' ? this.availableKpiFormulaOptions() : this.filterableFormulaOptions(),
  );
  readonly kpiFormulaOptions = computed<readonly UiOption[]>(() => [
    ...this.fuente.measureOptions(),
    ...opcionesDeFormulasDerivadas((key) => this.i18n.t(key)),
  ]);
  readonly usedKpiFormulas = computed<Set<KpiFormula>>(() => {
    const usados = new Set<KpiFormula>(
      this.customKpis()
        .filter((k) => !k.filter)
        .map((k) => k.formula),
    );
    if (this.caps.allows(P.dashboard.kpi.balance)) usados.add('amount');
    if (this.caps.allows(P.dashboard.kpi.ingresos)) usados.add('income');
    if (this.caps.allows(P.dashboard.kpi.gastos)) usados.add('expense');
    if (this.caps.allows(P.dashboard.kpi.recuento)) usados.add('count');
    return usados;
  });
  readonly availableKpiFormulaOptions = computed<readonly UiOption[]>(() =>
    this.kpiFormulaOptions().filter((o) => !this.usedKpiFormulas().has(o.value as KpiFormula)),
  );
  private diasDelPeriodo(): number {
    return diasDelRango(this.fuente.range());
  }
  private disponibleLiquido(): number {
    return this.store.available();
  }
  private deudaTarjetas(): number {
    return this.store.debt();
  }
  private cupoTotalTarjetas(): number {
    return sumBy(
      this.store.data().accounts.filter((a) => a.type === 'credit' && a.currency === this.store.baseCurrency()),
      (a) => a.limit ?? 0,
    );
  }
  private tarjetaMasUsada(): { name: string; count: number } | null {
    const conteo = new Map<string, number>();
    for (const m of this.fuente.movements()) {
      const cuenta = this.store.account(m.accountId);
      if (cuenta?.type === 'credit' && !m.anulado && !m.esReverso)
        conteo.set(cuenta.id, (conteo.get(cuenta.id) ?? 0) + 1);
    }
    let mejor: { id: string; count: number } | null = null;
    for (const [id, count] of conteo) if (!mejor || count > mejor.count) mejor = { id, count };
    return mejor
      ? { name: this.store.account(mejor.id)?.name ?? this.i18n.t('dashboard.kpi.noCard'), count: mejor.count }
      : null;
  }
  kpiValue(formula: KpiFormula): number | null {
    const movs = this.fuente.movements();
    const economicos = movs.filter(esEconomico);
    if (formula === 'savingsRate') return this.fuente.resumen().tasaDeAhorro;
    if (formula === 'expenseShare') {
      const ingreso = this.fuente.income();
      return ingreso > 0 ? (this.fuente.expense() / ingreso) * 100 : 0;
    }
    if (formula === 'dailyExpense' || formula === 'dailyIncome') {
      const total = formula === 'dailyExpense' ? this.fuente.expense() : this.fuente.income();
      return total / this.diasDelPeriodo();
    }
    if (formula === 'liquidityMonths' || formula === 'daysToDeplete') {
      const gastoDiario = this.fuente.expense() / this.diasDelPeriodo();
      if (gastoDiario <= 0) return 0;
      return formula === 'liquidityMonths'
        ? this.disponibleLiquido() / (gastoDiario * 30)
        : this.disponibleLiquido() / gastoDiario;
    }
    if (formula === 'expenseConcentration') return this.fuente.categoryDistribution()[0]?.percent ?? 0;
    if (formula === 'debtToIncome') {
      const ingreso = this.fuente.income();
      return ingreso > 0 ? (this.deudaTarjetas() / ingreso) * 100 : 0;
    }
    if (formula === 'avgPaymentDelay') {
      const personas = this.store.data().people.filter((p) => p.averagePaymentDays != null);
      if (!personas.length) return 0;
      return personas.reduce((s, p) => s + (p.averagePaymentDays ?? 0), 0) / personas.length;
    }
    if (formula === 'fixedExpenseShare' || formula === 'installmentExpenseShare') {
      const totalGasto = this.fuente.expense();
      if (totalGasto <= 0) return 0;
      const parcial =
        formula === 'fixedExpenseShare'
          ? gastoFiltrado(economicos, (m) => !!m.recurring)
          : gastoFiltrado(economicos, (m) => (m.installmentTotal ?? 1) > 1);
      return (parcial / totalGasto) * 100;
    }
    if (formula === 'creditUtilization') {
      const cupo = this.cupoTotalTarjetas();
      return cupo > 0 ? (this.deudaTarjetas() / cupo) * 100 : 0;
    }
    if (formula === 'mostUsedCard') return this.tarjetaMasUsada()?.count ?? 0;
    return this.graficas.measureValue(movs, formula);
  }
  kpiSeriesFor(formula: KpiFormula): number[] {
    if (FORMULAS_DE_FOTO.includes(formula)) return [];
    const historia = this.fuente.historial();
    const medir = (movs: readonly Movement[], medida: Measure) => this.graficas.measureValue(movs, medida);
    const valores = historia.map((punto) => valorDeKpiEnPunto(formula, punto, medir));
    return valores.every((valor) => valor === null) ? [] : valores.map((valor) => valor ?? 0);
  }
  private cumpleFiltro(m: Movement, filtro: KpiFilter): boolean {
    return this.graficas.dimensionKey(m, filtro.dimension).label === filtro.value;
  }
  kpiValueDe(kpi: KpiDefinition): number | null {
    const filtro = kpi.filter;
    if (!filtro) return this.kpiValue(kpi.formula);
    return valorDeKpiSobre(
      kpi.formula,
      this.fuente.movements().filter((m) => this.cumpleFiltro(m, filtro)),
      this.diasDelPeriodo(),
      (movs, medida) => this.graficas.measureValue(movs, medida),
    );
  }
  kpiSeriesDe(kpi: KpiDefinition): number[] {
    const filtro = kpi.filter;
    if (!filtro) return this.kpiSeriesFor(kpi.formula);
    const historia = this.fuente.historial();
    if (historia.some((punto) => !punto.movs)) return [];
    return historia.map(
      (punto) =>
        valorDeKpiSobre(
          kpi.formula,
          (punto.movs ?? []).filter((m) => this.cumpleFiltro(m, filtro)),
          diasDelRango(punto.rango),
          (movs, medida) => this.graficas.measureValue(movs, medida),
        ) ?? 0,
    );
  }
  kpiStatusFor(id: string, formula: KpiFormula, valor = this.kpiValue(formula)) {
    if (formula === 'mostUsedCard' || valor === null) return null;
    return estadoDe(valor, this.rangosDe(id, formula));
  }
  kpiProgressFor(formula: KpiFormula): number | null {
    if (!enPorcentaje(formula)) return null;
    const valor = this.kpiValue(formula);
    return valor === null ? null : Math.max(0, Math.min(100, valor));
  }
  kpiTrend(formula: KpiFormula): number | null {
    return this.variacion(this.kpiSeriesFor(formula));
  }
  tendenciaAbs(valor: number): string {
    return Math.abs(valor).toFixed(0);
  }
  kpiFormatValue(formula: KpiFormula, valor: number | null): string {
    if (valor === null) return SIN_DATO;
    if (formula === 'mostUsedCard') return this.tarjetaMasUsada()?.name ?? this.i18n.t('dashboard.kpi.noData');
    if (enPorcentaje(formula)) return `${valor.toFixed(0)}%`;
    if (formula === 'liquidityMonths')
      return this.i18n.t('dashboard.unit.months', { value: this.store.number(valor, 1) });
    if (formula === 'daysToDeplete' || formula === 'avgPaymentDelay')
      return this.i18n.t('dashboard.unit.days', { value: valor.toFixed(0) });
    return this.graficas.formatMeasure(valor, {
      measure: formula === 'dailyExpense' ? 'expense' : formula === 'dailyIncome' ? 'income' : formula,
    });
  }
  kpiHintFor(formula: KpiFormula): string {
    if (formula === 'mostUsedCard') {
      const top = this.tarjetaMasUsada();
      if (!top) return this.i18n.t('dashboard.kpi.defaultHint');
      const unidad = this.i18n.t(top.count === 1 ? 'dashboard.unit.movement' : 'dashboard.unit.movements');
      return this.i18n.t('dashboard.kpi.mostUsedCard.hint', { count: top.count, unit: unidad });
    }
    return this.i18n.t('dashboard.kpi.defaultHint');
  }
  kpiLabelFor(formula: KpiFormula): string {
    return this.kpiFormulaOptions().find((o) => o.value === formula)?.label ?? '';
  }
  kpiIcon(formula: KpiFormula): IconName {
    return iconoDeKpi(formula);
  }
  kpiTone(formula: KpiFormula): 'accent' | 'success' | 'danger' {
    return tonoDeKpi(formula);
  }
  kpiSubirEsBueno(formula: KpiFormula): boolean {
    return subirEsBueno(formula);
  }
  openKpiCreator(): void {
    const disponibles = this.availableKpiFormulaOptions();
    if (disponibles.length) this.newKpiFormula = disponibles[0].value as KpiFormula;
    this.kpiCreatorOpen.set(true);
  }
  private motivoDeRechazoDelKpi(
    label: string,
    dimension: Dimension | 'none',
    filtro: KpiFilter | undefined,
  ): string | null {
    if (!label) return 'dashboard.kpiForm.error.noLabel';
    if (dimension !== 'none' && !filtro) return 'dashboard.kpiForm.error.noFilterValue';
    if (filtro && !FORMULAS_FILTRABLES.includes(this.newKpiFormula)) return 'dashboard.kpiForm.error.notFilterable';
    const repetido = filtro
      ? this.usedKpiKeys().has(claveDeKpi(this.newKpiFormula, filtro))
      : this.usedKpiFormulas().has(this.newKpiFormula);
    return repetido ? 'dashboard.kpiForm.error.duplicate' : null;
  }
  createKpi(event: Event) {
    event.preventDefault();
    if (!this.caps.allows(P.dashboard.widget.crear)) return;
    const label = this.newKpiLabel.trim();
    const dimension = this.newKpiDimension();
    const filtro: KpiFilter | undefined =
      dimension !== 'none' && this.newKpiFilterValue ? { dimension, value: this.newKpiFilterValue } : undefined;
    const rechazo = this.motivoDeRechazoDelKpi(label, dimension, filtro);
    if (rechazo) {
      this.store.toast.set(this.i18n.t(rechazo));
      return;
    }
    this.kpiLayout.saveDefinitions([
      ...this.customKpis(),
      {
        id: `${KPI_CREADO_PREFIX}${Date.now()}`,
        label,
        formula: this.newKpiFormula,
        ...(filtro ? { filter: filtro } : {}),
      },
    ]);
    this.newKpiLabel = '';
    this.newKpiDimension.set('none');
    this.newKpiFilterValue = '';
    this.kpiCreatorOpen.set(false);
    this.store.toast.set(this.i18n.t('dashboard.log.indicatorAdded', { label }));
  }
  removeKpi(id: string) {
    if (!this.caps.allows(P.dashboard.widget.deshabilitar)) return;
    this.kpiLayout.saveDefinitions(this.customKpis().filter((k) => k.id !== id));
  }

  readonly customKpiItems = computed(() =>
    this.customKpis().map((kpi) => {
      const valor = this.kpiValueDe(kpi);
      const serie = this.kpiSeriesDe(kpi);
      const filtro = kpi.filter;
      return {
        id: kpi.id,
        label: kpi.label,
        icon: this.kpiIcon(kpi.formula),
        tone: this.kpiTone(kpi.formula),
        value: this.kpiFormatValue(kpi.formula, valor),
        hint: filtro
          ? `${this.i18n.t(`dashboard.dimension.${filtro.dimension}`)}: ${filtro.value}`
          : this.kpiHintFor(kpi.formula),
        series: serie,
        delta: this.variacion(serie),
        subirEsBueno: this.kpiSubirEsBueno(kpi.formula),
        progress: filtro ? null : this.kpiProgressFor(kpi.formula),
        status: this.kpiStatusFor(CUSTOM_KPI_PREFIX + kpi.id, kpi.formula, valor),
        caption: serie.length > 1 ? this.fuente.historiaEtiqueta() : '',
        formula: kpi.formula,
        ranges: this.rangosDe(CUSTOM_KPI_PREFIX + kpi.id, kpi.formula),
      };
    }),
  );
}
