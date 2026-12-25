import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
import { I18nService } from '@core/i18n';
import { CompromisosService } from '@core/compromisos';
import { patrimonioNeto } from '@core/saldos';
import { P } from '@core/modelo';
import type { Account } from '@core/state';
import { esMesDeReporte, periodoDeReporte, rangoDeReferencia } from './dominio/periodo-de-reporte';
import { fechaDeVencimiento } from './dominio/fecha-de-vencimiento';
import { CAPABILITIES, AppStore, esEconomico, esGasto, montoDeGasto, montoDeIngreso } from '@core/state';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import { downloadCsv, toCsv, sumBy } from '@core/utils';
import { parseMoney } from '@core/utils/money';
import { ponerAccionDeCabecera, type AccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { Rango, crearMovimientosDelPeriodo } from '@shared/historia';
import { formatoDeTasaDeAhorro, resumenDelPeriodo } from '@shared/resumen-del-periodo';
import { compactMoney as formatCompactMoney, SIN_DATO } from '@shared/utils';
import { adaptarGraficaAMovil } from '@shared/proyecciones';
import {
  type ChartOption,
  ChartThemeService,
  anillo,
  barrasAgrupadas,
  etiquetaDeCentro,
  lineaConCero,
} from '@ui/chart';
import { medidorDeUtilizacion } from './dominio/medidor-de-utilizacion';
import type { UiOption } from '@ui/select';
import { muestrasDeSecciones } from './dominio/muestras-de-secciones';
import { gastoPromedioMensual, mayorSubida, mesesCerrados } from './dominio/meses-cerrados';
import { HEALTHY_UTILIZATION_PERCENT, creditCards, nextCardDue } from '@features/accounts/dominio/card-insights';
import type { SegmentedOption } from '@ui/segmented';

import {
  cambiosDeCategorias,
  datosParaComparar,
  rangoDeComparacion,
  variacionDeReporte,
  type ComparacionDeReporte,
  type ModoDeComparacion,
} from './dominio/comparacion-de-periodos';
import { csvDeComparacion, textoParaCsv } from './dominio/csv-de-comparacion';
import {
  cambiosDeRecurrencias,
  compararRecurrenciasMesAMes,
  gastosSegunVinculo,
} from './dominio/gasto-recurrente-del-reporte';

export type ClaveDeReporte = 'ingresos' | 'categorias' | 'tendencia' | 'deuda' | 'patrimonio' | 'hallazgos';

const PERMISO_DE_REPORTE: Record<ClaveDeReporte, string> = {
  ingresos: P.reportes.comparativo.ver,
  categorias: P.reportes.categorias.ver,
  tendencia: P.reportes.tendencia.ver,
  deuda: P.reportes.deuda.ver,
  patrimonio: P.reportes.patrimonio.ver,
  hallazgos: P.reportes.hallazgos.ver,
};

@Injectable()
export class ReportsFachada {
  private readonly store = inject(AppStore);
  private readonly pantalla = inject(Pantalla);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly temaGrafica = inject(ChartThemeService);
  readonly i18n = inject(I18nService);
  readonly P = P;
  readonly sinDato = SIN_DATO;
  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  readonly cifrasOcultas = signal(false);
  readonly disponible = computed(() => this.store.available());
  readonly deudaTotal = computed(() => this.store.debt());
  private readonly compromisos = inject(CompromisosService);
  readonly prestamos = this.compromisos.prestamos;
  readonly hayPrestamosEnOtraMoneda = computed(() =>
    (this.compromisos.obligaciones.valor() ?? []).some(
      (prestamo) => prestamo.currency !== this.store.baseCurrency() && parseMoney(prestamo.totalOutstanding) > 0,
    ),
  );
  private readonly destruccion = inject(DestroyRef);
  readonly patrimonioNeto = computed(() =>
    patrimonioNeto(this.disponible(), this.investmentValue(), this.deudaTotal(), this.prestamos()),
  );
  private readonly cabecera = ponerAccionDeCabecera(() => this.accionDeCabecera());

  readonly dinero = (valor: number): string => this.store.money(valor);

  constructor() {
    this.compromisos.obligaciones.solicitar(this.destruccion);
  }

  conSigno(valor: number): string {
    const signo = valor > 0 ? '+' : valor < 0 ? '−' : '';
    return signo + this.dinero(Math.abs(valor));
  }

  private accionDeCabecera(): AccionDeCabecera | null {
    if (this.pantalla.dispositivo() !== 'movil' || this.seccion() !== 'summary') return null;
    if (!this.can(P.reportes.exportar) || this.exportacionBloqueada()) return null;
    return { icono: 'download', etiqueta: this.i18n.t('reports.exportReport'), ejecutar: () => this.exportReport() };
  }

  can(permiso: string): boolean {
    return this.capabilities.allows(permiso);
  }

  private readonly clavesDeTitulo: Record<ClaveDeReporte, string> = {
    ingresos: 'reports.incomeExpense.title',
    categorias: 'reports.categories.title',
    tendencia: 'reports.trend.title',
    deuda: 'reports.debtHealth.title',
    patrimonio: 'reports.netWorth.title',
    hallazgos: 'reports.insights.title',
  };

  readonly etiquetasDeReportes = computed(() =>
    this.reportesVisibles().map((clave) => this.i18n.t(this.clavesDeTitulo[clave])),
  );

  readonly seccionesDeReportes = computed<readonly SegmentedOption[]>(() => [
    { value: 'summary', label: this.i18n.t('reports.sections.summary') },
    { value: 'explorer', label: this.i18n.t('reports.sections.explorer') },
    ...(this.puedeCrearInforme() ? [{ value: 'builder', label: this.i18n.t('reports.sections.builder') }] : []),
  ]);

  readonly reportesVisibles = computed<readonly ClaveDeReporte[]>(() =>
    (Object.keys(PERMISO_DE_REPORTE) as ClaveDeReporte[]).filter((clave) => this.can(PERMISO_DE_REPORTE[clave])),
  );

  readonly puedeCrearInforme = computed(() => this.can(P.reportes.ver) && this.can(P.reportes.informes.crear));
  readonly seccion = signal<'summary' | 'explorer' | 'builder'>('summary');
  elegirSeccion(valor: unknown): void {
    if (valor === 'summary' || valor === 'explorer' || (valor === 'builder' && this.puedeCrearInforme()))
      this.seccion.set(valor);
  }
  private readonly urlDeSeccion = sincronizarConLaUrl(
    'vista',
    this.seccion,
    'summary',
    (v) => v === 'summary' || v === 'explorer' || (v === 'builder' && this.puedeCrearInforme()),
  );
  readonly reportPeriod = signal('1');
  readonly reportPeriodOptions = computed<readonly UiOption[]>(() => [
    { value: '1', label: this.i18n.t('reports.range.month') },
    { value: '3', label: this.i18n.t('reports.range.quarter') },
    { value: '6', label: this.i18n.t('reports.period.6') },
    { value: '12', label: this.i18n.t('reports.range.year') },
  ]);
  readonly reportPeriodSegments = computed<readonly SegmentedOption[]>(() =>
    this.reportPeriodOptions().map((opcion) => ({ value: opcion.value, label: opcion.label })),
  );
  private readonly urlDeReportes = sincronizarConLaUrl('meses', this.reportPeriod, '1', (v) =>
    ['1', '3', '4', '6', '12'].includes(v),
  );

  readonly mesPedido = signal('actual');
  private readonly urlDelMes = sincronizarConLaUrl(
    'mes',
    this.mesPedido,
    'actual',
    (v) => v === 'actual' || esMesDeReporte(v),
  );
  private readonly periodo = computed(() =>
    periodoDeReporte(this.store.hoy(), this.mesPedido(), Number(this.reportPeriod())),
  );
  readonly mesDeCorte = computed(() => this.periodo().mes);
  readonly esHistorico = computed(() => this.periodo().historico);
  readonly hoy = this.store.hoy;
  readonly locale = computed(() => this.store.preferences().locale);
  private readonly periodos = computed(() => this.periodo().periodos);
  readonly rangoDelReporte = computed<Rango>(() => this.periodo().rango);
  private readonly delPeriodo = crearMovimientosDelPeriodo(this.rangoDelReporte);
  readonly cargando = this.delPeriodo.cargando;
  readonly errorDeCarga = this.delPeriodo.error;
  readonly reintentar = this.delPeriodo.reintentar;
  readonly parcial = computed(
    () =>
      this.store.remoteState() === 'ready' && !this.cargando() && !this.errorDeCarga() && !this.delPeriodo.completos(),
  );
  readonly exportacionBloqueada = computed(() => this.cargando() || this.errorDeCarga() || this.parcial());
  readonly reportMovements = this.delPeriodo.movimientos;
  readonly reportApiMovements = this.delPeriodo.movimientosApi;
  readonly coberturaCompleta = this.delPeriodo.completos;
  private readonly economicos = computed(() => this.reportMovements().filter(esEconomico));
  private readonly gastos = computed(() => this.economicos().filter(esGasto));

  private readonly resumen = computed(() =>
    resumenDelPeriodo(
      { movimientos: this.reportMovements(), tablero: null, cuentaDe: (id) => this.store.account(id) },
      this.rangoDelReporte(),
      {},
    ),
  );
  readonly comparacionModo = signal<ModoDeComparacion>('ninguna');
  private readonly urlDeComparacion = sincronizarConLaUrl(
    'comparar',
    this.comparacionModo,
    'ninguna',
    (modo): modo is ModoDeComparacion =>
      modo === 'ninguna' || modo === 'anterior' || modo === 'anioAnterior' || modo === 'personalizado',
  );
  readonly comparacionDisponible = computed(
    () => this.can(P.reportes.comparativo.ver) || this.can(P.reportes.categorias.ver),
  );
  readonly mesReferencia = signal('');
  readonly mesReferenciaAdicional = signal('');
  private readonly urlDeReferencia = sincronizarConLaUrl(
    'referencia',
    this.mesReferencia,
    '',
    (mes) => !mes || esMesDeReporte(mes),
  );
  private readonly urlDeReferenciaAdicional = sincronizarConLaUrl(
    'referencia2',
    this.mesReferenciaAdicional,
    '',
    (mes) => !mes || esMesDeReporte(mes),
  );
  readonly rangoComparativo = computed(() => {
    if (this.seccion() !== 'summary' || !this.comparacionDisponible()) return null;
    const cantidad = Number(this.reportPeriod());
    return this.comparacionModo() === 'personalizado'
      ? rangoDeReferencia(this.hoy(), this.periodo(), this.mesReferencia(), cantidad)
      : rangoDeComparacion(this.rangoDelReporte(), cantidad, this.comparacionModo(), this.esHistorico());
  });
  readonly rangoComparativoAdicional = computed(() => {
    const primaria = this.rangoComparativo();
    const mes = this.mesReferenciaAdicional();
    if (!primaria || primaria.end.startsWith(mes + '-')) return null;
    return rangoDeReferencia(this.hoy(), this.periodo(), mes, Number(this.reportPeriod()));
  });
  private readonly delPeriodoAnterior = crearMovimientosDelPeriodo(this.rangoComparativo);
  private readonly delPeriodoAdicional = crearMovimientosDelPeriodo(this.rangoComparativoAdicional);

  readonly reintentarComparacion = (adicional = false): void => {
    if (this.errorDeCarga() || this.parcial()) this.reintentar();
    (adicional ? this.delPeriodoAdicional : this.delPeriodoAnterior).reintentar();
  };

  readonly comparacion = computed(() => this.construirComparacion(this.rangoComparativo(), this.delPeriodoAnterior));
  readonly comparacionAdicional = computed(() =>
    this.construirComparacion(this.rangoComparativoAdicional(), this.delPeriodoAdicional),
  );

  private construirComparacion(
    periodo: Rango | null,
    referencia: ReturnType<typeof crearMovimientosDelPeriodo>,
  ): ComparacionDeReporte | null {
    if (!periodo) return null;
    const sinCifras = {
      periodo,
      ingresos: null,
      gastos: null,
      neto: null,
      categorias: [],
      recurrente: null,
      sinVinculo: null,
      recurrencias: [],
      mesesDeRecurrencias: [],
    } as const;
    if (this.errorDeCarga() || referencia.error() || this.store.remoteState() === 'error') {
      return { ...sinCifras, estado: 'error' };
    }
    if (this.cargando() || referencia.cargando() || this.store.remoteState() === 'loading') {
      return { ...sinCifras, estado: 'cargando' };
    }
    if (!this.delPeriodo.completos() || !referencia.completos()) {
      return { ...sinCifras, estado: 'incompleta' };
    }

    const sinCategoria = this.i18n.t('movements.fallback.noCategory');
    const puedeVerCategorias = this.can(P.reportes.categorias.ver);
    const idsPorMovimiento = puedeVerCategorias
      ? new Map(
          [...(this.reportApiMovements() ?? []), ...(referencia.movimientosApi() ?? [])].map(
            (movimiento) => [movimiento.id, movimiento.links['category'] ?? null] as const,
          ),
        )
      : new Map<string, string | null>();
    const idDeCategoria = (movimiento: { id: string }) => idsPorMovimiento.get(movimiento.id) ?? null;
    const anterior = datosParaComparar(referencia.movimientos(), periodo, idDeCategoria, sinCategoria);
    const actual = this.resumen();
    const puedeVerCifras = this.can(P.reportes.comparativo.ver);
    const recurrenteActual = puedeVerCifras ? gastosSegunVinculo(this.reportMovements(), this.rangoDelReporte()) : null;
    const recurrenteAnterior = puedeVerCifras ? gastosSegunVinculo(referencia.movimientos(), periodo) : null;

    return {
      estado: 'lista',
      periodo,
      ingresos: puedeVerCifras ? variacionDeReporte(actual.ingreso, anterior.ingreso) : null,
      gastos: puedeVerCifras ? variacionDeReporte(actual.gasto, anterior.gasto) : null,
      neto: puedeVerCifras ? variacionDeReporte(actual.neto, anterior.neto) : null,
      recurrente:
        recurrenteActual && recurrenteAnterior
          ? variacionDeReporte(recurrenteActual.recurrente, recurrenteAnterior.recurrente)
          : null,
      sinVinculo:
        recurrenteActual && recurrenteAnterior
          ? variacionDeReporte(recurrenteActual.sinVinculo, recurrenteAnterior.sinVinculo)
          : null,
      mesesDeRecurrencias:
        recurrenteActual && recurrenteAnterior
          ? compararRecurrenciasMesAMes(recurrenteActual, recurrenteAnterior, this.rangoDelReporte(), periodo)
          : [],
      recurrencias:
        recurrenteActual && recurrenteAnterior && this.can(P.movimientos.ver)
          ? cambiosDeRecurrencias(recurrenteActual.recurrencias, recurrenteAnterior.recurrencias)
          : [],
      categorias: puedeVerCategorias
        ? cambiosDeCategorias(
            datosParaComparar(this.reportMovements(), this.rangoDelReporte(), idDeCategoria, sinCategoria).categorias,
            anterior.categorias,
          )
        : [],
    };
  }

  readonly movimientosApiDeComparacion = computed(() =>
    this.can(P.movimientos.ver) && this.comparacion()?.estado === 'lista'
      ? this.delPeriodoAnterior.movimientosApi()
      : null,
  );

  readonly movimientosDeComparacion = computed(() =>
    this.can(P.movimientos.ver) && this.comparacion()?.estado === 'lista' ? this.delPeriodoAnterior.movimientos() : [],
  );

  readonly movimientosApiDeComparacionAdicional = computed(() =>
    this.can(P.movimientos.ver) && this.comparacionAdicional()?.estado === 'lista'
      ? this.delPeriodoAdicional.movimientosApi()
      : null,
  );
  readonly movimientosDeComparacionAdicional = computed(() =>
    this.can(P.movimientos.ver) && this.comparacionAdicional()?.estado === 'lista'
      ? this.delPeriodoAdicional.movimientos()
      : [],
  );

  readonly reportIncome = computed(() => this.resumen().ingreso);
  readonly reportExpenses = computed(() => this.resumen().gasto);
  readonly reportNet = computed(() => this.resumen().neto);
  readonly reportSavingsRate = computed(() => formatoDeTasaDeAhorro(this.resumen().tasaDeAhorro));
  private readonly mesesCerrados = computed(() => mesesCerrados(this.periodos(), this.store.hoy()));
  private readonly gastosConMonto = computed(() =>
    this.gastos().map((movement) => ({
      date: movement.date,
      category: movement.category,
      monto: montoDeGasto(movement),
    })),
  );
  readonly reportAverageExpense = computed(() => gastoPromedioMensual(this.gastosConMonto(), this.mesesCerrados()));
  readonly gastoPromedioVisible = computed(() =>
    this.mesesCerrados().length ? this.dinero(this.reportAverageExpense()) : this.i18n.t('reports.noClosedMonths'),
  );

  private readonly nombreDeMes = computed(() => {
    const formato = new Intl.DateTimeFormat(this.store.preferences().locale, { month: 'short', timeZone: 'UTC' });
    return (mes: string) => formato.format(new Date(`${mes}-01T00:00:00Z`)).replace('.', '');
  });

  readonly reportSeries = computed(() => {
    const agrupados = new Map<string, { income: number; expense: number }>(
      this.periodos().map((mes) => [mes, { income: 0, expense: 0 }]),
    );
    for (const movement of this.economicos()) {
      const mes = movement.date.slice(0, 7);
      const valores = agrupados.get(mes) ?? { income: 0, expense: 0 };
      valores.income += montoDeIngreso(movement);
      valores.expense += montoDeGasto(movement);
      agrupados.set(mes, valores);
    }
    const nombre = this.nombreDeMes();
    return [...agrupados.entries()]
      .sort(([izquierda], [derecha]) => izquierda.localeCompare(derecha))
      .map(([mes, valores]) => ({
        key: mes,
        month: nombre(mes),
        income: valores.income,
        expense: valores.expense,
        net: valores.income - valores.expense,
      }));
  });

  readonly reportCategories = computed(() => {
    const totales = new Map<string, number>();
    for (const movement of this.gastos())
      totales.set(movement.category, (totales.get(movement.category) ?? 0) + montoDeGasto(movement));
    const total = sumBy([...totales.values()], (valor) => valor);
    return [...totales.entries()]
      .sort(([, izquierda], [, derecha]) => derecha - izquierda)
      .slice(0, 6)
      .map(([name, value]) => ({ name, value, percent: total ? Math.round((value / total) * 100) : 0 }));
  });

  readonly topCategory = computed(() => {
    const primera = this.reportCategories()[0];
    return { name: primera?.name ?? this.i18n.t('people.noData'), value: primera?.value ?? 0 };
  });

  readonly hayMovimientos = computed(() => this.economicos().length > 0);

  readonly investmentValue = computed(() => {
    const moneda = this.store.baseCurrency();
    return sumBy(
      this.store.data().investments.filter((i) => i.currency === moneda),
      (i) => i.value,
    );
  });

  compactMoney(value: number): string {
    return formatCompactMoney(value, this.store.preferences().locale);
  }

  private readonly compacto = (valor: number) => this.compactMoney(valor);

  readonly incomeExpenseOption = computed(() => {
    const palette = this.temaGrafica.palette();
    const serie = this.reportSeries();
    return barrasAgrupadas(
      palette,
      serie.map((punto) => punto.month),
      [
        {
          nombre: this.i18n.t('reports.legend.income'),
          valores: serie.map((punto) => punto.income),
          color: palette.success,
        },
        {
          nombre: this.i18n.t('reports.legend.expense'),
          valores: serie.map((punto) => punto.expense),
          color: palette.danger,
        },
      ],
      this.dinero,
      this.compacto,
    );
  });

  readonly categoriesOption = computed(() =>
    anillo(
      this.temaGrafica.palette(),
      this.reportCategories().map((categoria) => ({ nombre: categoria.name, valor: categoria.value })),
      this.dinero,
      { valor: this.compactMoney(this.reportExpenses()), etiqueta: this.i18n.t('reports.categories.totalLabel') },
    ),
  );

  readonly trendOption = computed(() => {
    const palette = this.temaGrafica.palette();
    const serie = this.reportSeries();
    return lineaConCero(
      palette,
      serie.map((punto) => punto.month),
      [
        {
          nombre: this.i18n.t('reports.trend.series'),
          valores: serie.map((punto) => punto.net),
          color: palette.accent,
        },
      ],
      this.dinero,
      this.compacto,
    );
  });

  readonly incomeExpenseMovilOption = computed(() => this.paraMovil(this.incomeExpenseOption()));
  readonly trendMovilOption = computed(() => this.paraMovil(this.trendOption()));

  readonly categoriesMovilOption = computed(() => {
    const base = this.categoriesOption() as Record<string, unknown> & { series: Record<string, unknown>[] };
    const etiqueta = etiquetaDeCentro(
      this.temaGrafica.palette(),
      this.compactMoney(this.reportExpenses()),
      this.i18n.t('reports.categories.totalLabel'),
      true,
    );
    return {
      ...base,
      legend: { show: false },
      media: undefined,
      series: base.series.map((serie) => ({
        ...serie,
        center: ['50%', '50%'],
        radius: ['70%', '86%'],
        label: etiqueta,
      })),
    };
  });

  readonly leyendaDeCategorias = computed(() => {
    const colores = this.temaGrafica.palette().categorical;
    return this.reportCategories().map((categoria, indice) => ({
      ...categoria,
      color: colores[indice % colores.length],
    }));
  });

  private paraMovil(opcion: ChartOption): ChartOption {
    return adaptarGraficaAMovil(opcion, { compactar: (valor) => this.compactMoney(valor) });
  }

  private readonly tarjetas = computed(() => creditCards(this.store.data().accounts));
  private readonly deudaDe = (tarjeta: Account) => this.store.deudaDe(tarjeta);

  readonly utilization = computed(() => {
    const cupo = sumBy(this.tarjetas(), (tarjeta) => tarjeta.limit ?? 0);
    return cupo > 0 ? (sumBy(this.tarjetas(), this.deudaDe) / cupo) * 100 : null;
  });
  readonly utilizationOption = computed(() =>
    medidorDeUtilizacion(
      this.temaGrafica.palette(),
      this.utilization() ?? 0,
      this.i18n.t('reports.debtHealth.utilization.label'),
      HEALTHY_UTILIZATION_PERCENT,
    ),
  );
  readonly nextDue = computed(() => {
    const proximo = nextCardDue(this.tarjetas(), this.deudaDe, this.store.hoy());
    if (!proximo) return null;
    const fecha = fechaDeVencimiento(proximo.date, this.store.preferences().locale);
    return { fecha, tarjeta: proximo.account.name };
  });
  readonly estimatedInterest = computed(() => {
    const conTasa = this.tarjetas().filter((tarjeta) => tarjeta.annualRate !== undefined);
    if (!conTasa.length) return null;
    const total = conTasa.reduce(
      (suma, tarjeta) => suma + this.deudaDe(tarjeta) * fraccionMensualDesdeEA(tarjeta.annualRate ?? 0),
      0,
    );
    return Math.round(total * 100) / 100;
  });

  readonly insights = computed(() => {
    const t = (clave: string, parametros?: Record<string, string | number>) => this.i18n.t(clave, parametros);
    const total = this.reportExpenses();
    const lista: string[] = [];
    if (this.parcial()) return [t('reports.partialWarning')];
    if (total > 0) {
      const sinVinculo = gastosSegunVinculo(this.reportMovements(), this.rangoDelReporte()).sinVinculo;
      lista.push(t('reports.insights.unlinkedShare', { percent: Math.round((sinVinculo / total) * 100) }));
    } else {
      lista.push(t('reports.insights.noExpenses'));
    }
    const comparacion = this.comparacion();
    if (comparacion?.estado === 'lista' && this.can(P.reportes.categorias.ver)) {
      const mayor = comparacion.categorias.find((cat) => cat.diferencia > 0);
      lista.push(
        mayor
          ? t('reports.insights.categoryIncrease', { name: mayor.nombre, amount: this.dinero(mayor.diferencia) })
          : t('reports.insights.noIncreaseAgainstReference'),
      );
    } else if (comparacion || this.mesesCerrados().length < 2) {
      lista.push(t('reports.insights.noComparison'));
    } else {
      const subida = this.mayorSubida();
      lista.push(
        subida
          ? t('reports.insights.categoryUp', { name: subida.nombre, percent: subida.porcentaje })
          : t('reports.insights.noCategoryUp'),
      );
    }
    const sinCategoria = this.gastos().filter(
      (movement) => !movement.category || movement.category === t('movements.fallback.noCategory'),
    ).length;
    lista.push(
      sinCategoria
        ? t('reports.insights.uncategorized', { count: sinCategoria })
        : t('reports.insights.allCategorized'),
    );
    return lista;
  });

  private mayorSubida(): { nombre: string; porcentaje: number } | null {
    return mayorSubida(this.gastosConMonto(), this.mesesCerrados());
  }

  readonly muestras = computed(() =>
    muestrasDeSecciones({
      categorias: this.reportCategories(),
      serie: this.reportSeries(),
      deudaTotal: this.store.debt(),
      patrimonioNeto: this.patrimonioNeto(),
      hallazgos: this.insights().length,
      dinero: this.dinero,
      textoDeHallazgos: (cantidad) => this.i18n.t('reports.sample.insights', { count: cantidad }),
      sinDato: SIN_DATO,
    }),
  );

  exportReport(): void {
    const SALTO = '\r\n';
    if (!this.can(P.reportes.exportar) || this.exportacionBloqueada()) return;
    const meses = toCsv(this.reportSeries(), [
      { header: this.i18n.t('reports.csv.month'), value: (fila) => fila.month },
      { header: this.i18n.t('reports.csv.income'), value: (fila) => fila.income },
      { header: this.i18n.t('reports.csv.expense'), value: (fila) => fila.expense },
      { header: this.i18n.t('reports.csv.net'), value: (fila) => fila.net },
    ]);
    const categorias = toCsv(this.reportCategories(), [
      { header: this.i18n.t('reports.csv.category'), value: (fila) => textoParaCsv(fila.name) },
      { header: this.i18n.t('reports.csv.expense'), value: (fila) => fila.value },
      { header: this.i18n.t('reports.csv.percentage'), value: (fila) => fila.percent },
    ]);
    const periodo = this.i18n.t('reports.csv.periodRow', { months: this.reportPeriod() });
    const comparacion = this.comparacion();
    const bloques = [periodo, '', meses, '', categorias];
    for (const referencia of [comparacion, this.comparacionAdicional()]) {
      if (!referencia) continue;
      bloques.push(
        '',
        this.i18n.t('reports.comparison.title'),
        ...csvDeComparacion(referencia, this.rangoDelReporte(), this.i18n.t.bind(this.i18n)),
      );
    }
    downloadCsv(`finanzas-reporte-${this.mesDeCorte()}-${this.reportPeriod()}m.csv`, bloques.join(SALTO));
    this.store.toast.set(this.i18n.t('reports.exportToast'));
  }
}
