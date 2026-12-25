import {
  afterNextRender,
  Injectable,
  computed,
  effect,
  inject,
  Injector,
  linkedSignal,
  runInInjectionContext,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { P } from '@core/modelo';
import { notifier } from '@core/notifications/notifier';
import { CAPABILITIES, type Account } from '@core/state';
import { crearMovimientosDelPeriodo } from '@shared/historia';
import { FuentesDeLiquidez } from './estado/fuentes-de-liquidez';
import { EjecucionDelPlanApi } from './componentes/ejecucion-del-plan.api';
import { BorradorEntreVistasServicio } from './borrador-entre-vistas';
import { sincronizarConLaUrl } from '@core/utils/url-state';
import {
  type EntornoDeProyeccion,
  type MedidaDeComparacion,
  type VistaDeGrafica,
  comparacionDeEscenarios,
  conVista,
  crecimientoDeInversion,
  mesAMes,
  cuotasPorMes,
  flujoYMeta,
  interesesComparados,
  lineaDeTiempoDeDeudas,
  mapaDeDeudas,
  adaptarGraficaAMovil,
  saldosEnElTiempo,
} from '@shared/proyecciones';
import { compactMoney as formatCompactMoney } from '@shared/utils';
import { ChartThemeService, type ChartOption, type GrupoDeMenuDeGrafica } from '@ui/chart';
import { Pantalla } from '@ui/pantalla';
import type { UiOption } from '@ui/select';
import { BudgetsFachada } from '@features/budgets/budgets-fachada';
import { SimuladorDePlanificacion } from './estado/simulador';
import { type CifraDeMetrica, cifraDeMetrica, valorVisibleDeMetrica } from './dominio/metricas';
import { vistaDeMeta } from './dominio/vista-de-meta';
import { type DestinoDeGuardado, destinosDeGuardado, menuDePlan } from './dominio/menu-de-plan';
import { SECCIONES_DEL_PLAN, type SeccionDelPlan } from './dominio/plan-tableta-logica';
import { type FilaDePresupuesto, estadoDelPresupuesto } from '@shared/presupuestos';
import type { VistasGuardadasComponent } from '@shared/vistas-guardadas';
import type { TipoDeVista } from '@core/api';
import type { IconName } from '@ui/icon';

type PestanaDePlanificacion = 'Deudas' | 'Compra' | 'Vacaciones' | 'Inversión';

export interface Metrica extends CifraDeMetrica {
  readonly label: string;
  readonly hint: string;
  readonly tono?: 'bien' | 'mal';
}

export interface MetaDeAhorro {
  readonly clave: string;
  readonly nombre: string;
  readonly icono: IconName;
  readonly tinte: string;
  readonly color: string;
  readonly actual: string;
  readonly total: string;
  readonly porcentaje: number;
  readonly definida: boolean;
  readonly completa: boolean;
  readonly faltan: string;
  readonly fecha: string | null;
}

@Injectable()
export class PlanningFachada extends SimuladorDePlanificacion {
  readonly presupuestos = inject(BudgetsFachada);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly pantalla = inject(Pantalla);
  private readonly inyector = inject(Injector);
  private readonly ruta = inject(ActivatedRoute, { optional: true });
  private fuenteDeLiquidez?: FuentesDeLiquidez;
  // Se solicita una sola vez al mostrar el primer consumidor, no al entrar al resumen de presupuestos.
  get liquidez(): FuentesDeLiquidez {
    return (this.fuenteDeLiquidez ??= runInInjectionContext(this.inyector, () => new FuentesDeLiquidez(this)));
  }

  readonly ejecucion = inject(EjecucionDelPlanApi);
  readonly borradorEntreVistas = inject(BorradorEntreVistasServicio);
  readonly locale = computed(() => this.store.preferences().locale);
  readonly monedaBase = this.store.baseCurrency;
  readonly organizacionId = computed(() => this.store.organization()?.id);
  readonly puedeVerCalendario = computed(() => this.capabilities.allows(P.calendario.ver));
  cuentasDeCaja(moneda = this.monedaBase()): readonly Account[] {
    return this.store.data().accounts.filter((cuenta) => cuenta.type !== 'credit' && cuenta.currency === moneda);
  }
  saldoDeCuenta(cuenta: Account): number {
    return this.store.balance(cuenta);
  }
  movimientosDelPeriodo(rango: Parameters<typeof crearMovimientosDelPeriodo>[0]) {
    return crearMovimientosDelPeriodo(rango);
  }
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly metasDeAhorro = computed<readonly MetaDeAhorro[]>(() => {
    const locale = this.store.preferences().locale;
    const vacaciones = vistaDeMeta({
      actual: this.metaAhorroInicial(),
      total: this.metaMonto(),
      fechaObjetivo: this.metaFecha(),
      locale,
    });
    const inversion = vistaDeMeta({
      actual: this.valorInvertido(),
      total: this.inversion().valorFinal,
      fechaObjetivo: this.inversionFecha(),
      locale,
    });
    return [
      {
        clave: 'vacaciones',
        nombre: this.i18n.t('planning.tab.vacation'),
        icono: 'travel',
        tinte: 'bg-info-soft text-primary',
        color: 'var(--primary)',
        actual: this.money(this.metaAhorroInicial()),
        total: this.money(this.metaMonto()),
        porcentaje: vacaciones.porcentaje,
        definida: vacaciones.definida,
        completa: vacaciones.completa,
        faltan: this.money(vacaciones.faltan),
        fecha: vacaciones.fecha,
      },
      {
        clave: 'inversion',
        nombre: this.i18n.t('planning.tab.investment'),
        icono: 'portfolio',
        tinte: 'bg-success-soft text-success',
        color: 'var(--success)',
        actual: this.money(this.valorInvertido()),
        total: this.money(this.inversion().valorFinal),
        porcentaje: inversion.porcentaje,
        definida: inversion.definida,
        completa: inversion.completa,
        faltan: this.money(inversion.faltan),
        fecha: inversion.fecha,
      },
    ];
  });

  readonly adelantoDelSimulador = computed(() => {
    const mes = this.escenario().mesSinDeudas;
    if (!this.hayDeudas() || mes === null) return null;
    return this.i18n.t('planning.sim.entry.debtFree', { month: this.etiquetaDeMes(mes) });
  });

  readonly planningTabs: readonly PestanaDePlanificacion[] = ['Deudas', 'Compra', 'Vacaciones', 'Inversión'];
  private readonly planningTabLabels: Record<PestanaDePlanificacion, string> = {
    Deudas: 'planning.tab.debt',
    Compra: 'planning.tab.purchase',
    Vacaciones: 'planning.tab.vacation',
    Inversión: 'planning.tab.investment',
  };
  private readonly planningPermissions: Record<PestanaDePlanificacion, string> = {
    Deudas: P.planificacion.deudas.ver,
    Compra: P.planificacion.compras.ver,
    Vacaciones: P.planificacion.vacaciones.ver,
    Inversión: P.planificacion.inversiones.ver,
  };
  readonly visiblePlanningTabs = computed(() =>
    this.planningTabs.filter((tab) => this.capabilities.allows(this.planningPermissions[tab])),
  );
  readonly planningTab = this.pestana;
  private readonly urlDePlanificacion = sincronizarConLaUrl('objetivo', this.planningTab, 'Deudas', (v) =>
    (this.planningTabs as readonly string[]).includes(v),
  );
  private readonly ajustarPlanificacion = effect(() => {
    const visibles = this.visiblePlanningTabs();
    if (visibles.length && !visibles.includes(this.planningTab())) this.planningTab.set(visibles[0]);
  });

  sufijo(tab: PestanaDePlanificacion): string {
    return this.planningTabLabels[tab].replace('planning.tab.', '');
  }

  private readonly tiposDePlan: Record<PestanaDePlanificacion, TipoDeVista> = {
    Deudas: 'plan.deudas',
    Compra: 'plan.compras',
    Vacaciones: 'plan.vacaciones',
    Inversión: 'plan.inversiones',
  };
  readonly tipoDePlan = computed(() => this.tiposDePlan[this.planningTab()]);

  tabLabel(tab: PestanaDePlanificacion): string {
    return this.i18n.t(this.planningTabLabels[tab]);
  }

  readonly ordenes = computed<UiOption[]>(() => [
    { value: 'tasa', label: this.i18n.t('planning.sim.order.rate') },
    { value: 'saldo', label: this.i18n.t('planning.sim.order.balance') },
  ]);

  money(valor: number): string {
    return this.store.money(valor);
  }
  compactMoney(valor: number): string {
    return formatCompactMoney(valor, this.store.preferences().locale);
  }
  valorDeMetrica(metrica: Metrica): string {
    return valorVisibleDeMetrica(metrica, this.movil(), (valor) => this.compactMoney(valor));
  }
  numero(valor: unknown): number {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? Math.max(0, convertido) : 0;
  }

  private readonly entorno = computed<EntornoDeProyeccion>(() => ({
    palette: this.temaGrafica.palette(),
    etiquetas: this.etiquetas(),
    dinero: (valor) => this.store.money(valor),
    t: (clave, params) => this.i18n.t(clave, params),
  }));

  readonly nombreDeEscenario = signal('');
  guardarEscenarioConNombre(
    instantanea?: Omit<import('@shared/proyecciones').EscenarioGuardado, 'id' | 'nombre'>,
  ): void {
    this.guardarEscenario(this.nombreDeEscenario(), instantanea);
    this.nombreDeEscenario.set('');
  }
  readonly vistas = computed<UiOption[]>(() =>
    (['original', 'linea', 'area', 'barras', 'apiladas'] as VistaDeGrafica[]).map((v) => ({
      value: v,
      label: this.i18n.t(`planning.sim.view.${v}`),
    })),
  );
  readonly medidas = computed<UiOption[]>(() =>
    (['saldoTotal', 'ahorroAcumulado', 'flujoLibre'] as MedidaDeComparacion[]).map((m) => ({
      value: m,
      label: this.i18n.t(`planning.sim.compare.${m}`),
    })),
  );
  private conVista(opcion: ChartOption): ChartOption {
    return this.paraPantalla(conVista(opcion, this.vista()));
  }
  private paraPantalla(opcion: ChartOption): ChartOption {
    return this.movil() ? adaptarGraficaAMovil(opcion, { compactar: (valor) => this.compactMoney(valor) }) : opcion;
  }

  readonly gruposDeVista = computed<readonly GrupoDeMenuDeGrafica[]>(() => [
    {
      titulo: this.i18n.t('planning.sim.view.label'),
      opciones: this.vistas(),
      valor: this.vista(),
      cambiar: (valor) => this.vista.set(valor as VistaDeGrafica),
    },
  ]);
  readonly gruposDeComparacion = computed<readonly GrupoDeMenuDeGrafica[]>(() => [
    ...this.gruposDeVista(),
    {
      titulo: this.i18n.t('planning.sim.compare.measure'),
      opciones: this.medidas(),
      valor: this.medidaDeComparacion(),
      cambiar: (valor) => this.medidaDeComparacion.set(valor as MedidaDeComparacion),
    },
  ]);

  readonly graficaDeSaldos = computed(() =>
    this.conVista(saldosEnElTiempo(this.base(), this.escenario(), this.eventosVigentes(), this.entorno())),
  );
  readonly graficaMesAMes = computed(() =>
    this.conVista(mesAMes(this.escenario(), this.flujoMensual(), this.entorno(), this.recorte())),
  );
  readonly graficaDeComparacion = computed(() =>
    this.conVista(comparacionDeEscenarios(this.escenariosAComparar(), this.medidaDeComparacion(), this.entorno())),
  );
  readonly graficaDeCuotas = computed(() => this.conVista(cuotasPorMes(this.escenario(), this.entorno())));
  readonly graficaDeIntereses = computed(() =>
    this.paraPantalla(interesesComparados(this.base(), this.escenario(), this.entorno())),
  );
  readonly graficaDeLineaDeTiempo = computed(() =>
    this.paraPantalla(lineaDeTiempoDeDeudas(this.base(), this.escenario(), this.entorno())),
  );
  readonly graficaDeMapa = computed(() => this.paraPantalla(mapaDeDeudas(this.deudasDelEscenario(), this.entorno())));
  readonly graficaDeFlujo = computed(() =>
    this.conVista(flujoYMeta(this.escenario(), this.metaMonto(), this.entorno())),
  );
  readonly graficaDeInversion = computed(() =>
    this.conVista(
      crecimientoDeInversion(this.inversion(), { ...this.entorno(), etiquetas: this.etiquetasDeInversion() }),
    ),
  );

  readonly metricas = computed<Metrica[]>(() => {
    const t = (clave: string, params?: Record<string, string | number>) => this.i18n.t(clave, params);
    switch (this.planningTab()) {
      case 'Compra': {
        const serie = this.serieDeLaCompra();
        return [
          {
            label: t('planning.sim.metric.purchaseInstallment'),
            ...cifraDeMetrica(this.cuotaDeLaCompra(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.purchaseInstallmentHint', { n: this.compraCuotas() }),
          },
          {
            label: t('planning.sim.metric.purchaseInterest'),
            ...cifraDeMetrica(serie?.interesTotal ?? 0, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.purchaseInterestHint'),
          },
          {
            label: t('planning.sim.metric.minFreeCash'),
            ...cifraDeMetrica(this.flujoLibreMinimo(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.versus', { amount: this.money(this.flujoLibreMinimoBase()) }),
            tono: this.flujoLibreMinimo() < 0 ? 'mal' : 'bien',
          },
          {
            label: t('planning.sim.metric.purchaseEnds'),
            value: this.etiquetaDeMes(serie?.mesFinal ?? null),
            hint: t('planning.sim.metric.purchaseEndsHint'),
          },
        ];
      }
      case 'Vacaciones':
        return [
          {
            label: t('planning.sim.metric.goal'),
            ...cifraDeMetrica(this.metaMonto(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.goalHint', { n: this.mesesAlaMeta() }),
          },
          {
            label: t('planning.sim.metric.goalMissing'),
            ...cifraDeMetrica(this.faltaParaLaMeta(), (valor) => this.money(valor)),
            hint:
              this.faltaParaLaMeta() === 0
                ? t('planning.sim.metric.goalMissingDone')
                : t('planning.sim.metric.goalHint', { n: this.mesesAlaMeta() }),
          },
          {
            label: t('planning.sim.metric.neededSaving'),
            ...cifraDeMetrica(this.aporteNecesarioMeta(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.neededSavingHint'),
          },
          {
            label: t('planning.sim.metric.avgFreeCash'),
            ...cifraDeMetrica(this.flujoLibrePromedio(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.avgFreeCashHint'),
            tono: this.flujoLibrePromedio() >= this.aporteNecesarioMeta() ? 'bien' : 'mal',
          },
          {
            label: t('planning.sim.metric.goalReached'),
            value: this.etiquetaDeMes(this.escenario().mesDeMeta),
            hint: t('planning.sim.metric.goalReachedHint'),
          },
        ];
      case 'Inversión': {
        const inversion = this.inversion();
        return [
          {
            label: t('planning.sim.metric.finalValue'),
            ...cifraDeMetrica(inversion.valorFinal, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.finalValueHint', { n: this.mesesDeInversion() }),
          },
          {
            label: t('planning.sim.metric.contributed'),
            ...cifraDeMetrica(inversion.aportadoFinal, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.contributedHint'),
          },
          {
            label: t('planning.sim.metric.yield'),
            ...cifraDeMetrica(inversion.rendimiento, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.yieldHint', { rate: this.inversionTasa() }),
            tono: 'bien',
          },
        ];
      }
      default:
        return [
          {
            label: t('planning.sim.metric.totalDebt', { currency: this.monedaBase() }),
            ...cifraDeMetrica(this.deudaTotal(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.monthlyNow', { amount: this.money(this.cuotaDelPrimerMes()) }),
          },
          {
            label: t('planning.sim.metric.debtFree'),
            value: this.etiquetaDeMes(this.escenario().mesSinDeudas),
            hint: t('planning.sim.metric.withoutChanges', { month: this.etiquetaDeMes(this.base().mesSinDeudas) }),
          },
          {
            label: t('planning.sim.metric.interestSaved'),
            ...cifraDeMetrica(this.interesAhorrado(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.interestTotal', { amount: this.money(this.escenario().interesTotal) }),
            tono: this.interesAhorrado() >= 0 ? 'bien' : 'mal',
          },
          {
            label: t(this.modoDeDeudas() === 'fecha' ? 'planning.debtMode.required' : 'planning.sim.extraMonthly'),
            value:
              this.modoDeDeudas() === 'fecha' && this.abonoObjetivo() === null
                ? t('planning.debtMode.unreachable')
                : this.money(this.abonoAplicado()),
            hint: this.modoDeDeudas() === 'fecha' ? t('planning.debtMode.monthEnd') : '',
          },
        ];
    }
  });

  readonly orientacion = this.pantalla.orientacion;
  readonly horizontal = computed(() => this.orientacion() === 'horizontal');

  readonly dispositivo = this.pantalla.dispositivo;
  readonly retornoDelCalendario = this.borradorEntreVistas.recuperar();
  private readonly seccionInicial: SeccionDelPlan =
    this.movil() && !this.retornoDelCalendario && this.ruta?.snapshot?.queryParamMap.get('seguimiento') !== 'ejecucion'
      ? 'presupuestos'
      : 'simulador';
  readonly seccion = signal<SeccionDelPlan>(this.seccionInicial);
  private readonly urlDeSeccion = sincronizarConLaUrl('seccion', this.seccion, this.seccionInicial, (v) =>
    SECCIONES_DEL_PLAN.some((item) => item.valor === v),
  );
  readonly enSimulador = computed(() => this.seccion() === 'simulador' || this.seccion() === 'escenarios');
  readonly simuladorVisitado = linkedSignal<boolean, boolean>({
    source: this.enSimulador,
    computation: (visible, anterior) => visible || (anterior?.value ?? false),
  });
  readonly seccionesDelPlan = computed(() =>
    SECCIONES_DEL_PLAN.map((item) => ({ ...item, etiqueta: this.i18n.t(item.claveI18n) })),
  );
  readonly opcionesDeSeccion = computed(() =>
    this.seccionesDelPlan().map((item) => ({ value: item.valor, label: item.etiqueta, icon: item.icono })),
  );
  readonly opcionesDeSeccionMovil = computed(() =>
    this.opcionesDeSeccion()
      .filter((opcion) => opcion.value !== 'escenarios')
      .map(({ value, label }) => ({ value, label })),
  );
  readonly presupuestoElegidoId = signal<string | null>(null);
  readonly panelDePresupuestoAbierto = signal(false);
  private readonly conDetalleAlLado = computed(() =>
    this.pantalla.dispositivo() === 'tableta' ? this.horizontal() : !this.movil(),
  );
  private readonly elegirPrimerPresupuesto = effect(() => {
    const primera = this.presupuestos.filas()[0];
    if (this.conDetalleAlLado() && !untracked(this.presupuestoElegidoId) && primera)
      this.presupuestoElegidoId.set(primera.categoria.id);
  });

  elegirPresupuesto(fila: FilaDePresupuesto): void {
    this.presupuestoElegidoId.set(fila.categoria.id);
    this.presupuestos.cancelar();
    if (!this.conDetalleAlLado()) this.panelDePresupuestoAbierto.set(true);
  }
  cerrarPanelDePresupuesto(): void {
    this.panelDePresupuestoAbierto.set(false);
    this.presupuestos.cancelar();
  }

  readonly vistasGuardadas = signal<VistasGuardadasComponent | null>(null);
  readonly hojaDeGuardadoAbierta = signal(false);
  readonly nombreDeGuardado = signal('');
  readonly errorDeGuardado = signal('');
  readonly destinoElegido = signal<DestinoDeGuardado | null>(null);
  readonly menuDelPlan = computed(() => {
    const vistas = this.vistasGuardadas();
    return menuDePlan({
      opciones: vistas?.opciones() ?? [],
      seleccion: vistas?.seleccion() ?? '',
      escenarios: this.escenariosDisponibles(),
      ocultos: this.escenariosOcultos(),
    });
  });
  readonly opcionesDeDestino = computed(() => destinosDeGuardado(this.vistasGuardadas()?.puedeCrear() ?? false));
  readonly destinoDeGuardado = computed(() => {
    const { destinos, porDefecto } = this.opcionesDeDestino();
    const elegido = this.destinoElegido();
    return elegido && destinos.includes(elegido) ? elegido : porDefecto;
  });

  guardarMetaEnElPlan(): void {
    if (!this.vistasGuardadas()?.esPropia()) {
      void notifier().then((avisar) => avisar.info(this.i18n.t('planning.ultra.goalNeedsPlan')));
      return;
    }
    afterNextRender(() => void this.vistasGuardadas()?.guardarCambios(), { injector: this.inyector });
  }

  elegirPlanGuardado(id: string): void {
    void this.vistasGuardadas()?.elegir(id);
  }
  abrirHojaDeGuardado(): void {
    this.errorDeGuardado.set('');
    this.nombreDeGuardado.set('');
    this.destinoElegido.set(null);
    this.hojaDeGuardadoAbierta.set(true);
  }
  async guardarDesdeLaHoja(): Promise<void> {
    if (this.destinoDeGuardado() === 'escenario') {
      this.guardarEscenario(this.nombreDeGuardado());
      this.hojaDeGuardadoAbierta.set(false);
      return;
    }
    const vistas = this.vistasGuardadas();
    if (!vistas) return;
    vistas.nombre.set(this.nombreDeGuardado());
    vistas.panel.set('nuevo');
    await vistas.confirmar();
    if (vistas.error()) this.errorDeGuardado.set(vistas.error());
    else this.hojaDeGuardadoAbierta.set(false);
  }

  readonly nivelTotalDePresupuestos = computed(() => {
    const { limite, gastado } = this.presupuestos.resumen();
    return estadoDelPresupuesto(gastado, limite).nivel;
  });
  readonly porcentajeTotalDePresupuestos = computed(() => {
    const { limite, gastado } = this.presupuestos.resumen();
    return limite > 0 ? Math.min(100, Math.round((gastado / limite) * 100)) : 0;
  });
  fondoDeCategoria(fila: FilaDePresupuesto): string {
    return `color-mix(in srgb, ${fila.categoria.color} 16%, var(--surface))`;
  }
}
