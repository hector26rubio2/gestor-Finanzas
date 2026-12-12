import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { sincronizarConLaUrl } from '@core/routing/url-state';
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
import { SimuladorDePlanificacion } from './simulador';
import { type CifraDeMetrica, cifraDeMetrica, valorVisibleDeMetrica } from './metricas';
import { vistaDeMeta } from './vista-de-meta';
import type { TipoDeVista } from '@core/api';
import type { SegmentedOption } from '@ui/segmented';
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
export class PlanningFachada {
  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly sim = inject(SimuladorDePlanificacion);
  private readonly capabilities = inject(CAPABILITIES);
  private readonly temaGrafica = inject(ChartThemeService);
  private readonly pantalla = inject(Pantalla);
  readonly movil = computed(() => this.pantalla.dispositivo() === 'movil');
  readonly vistaPrincipal = signal<'presupuesto' | 'metas'>('presupuesto');
  readonly simuladorAbierto = signal(false);
  readonly opcionesPrincipales = computed<readonly SegmentedOption[]>(() => [
    { value: 'presupuesto', label: this.i18n.t('planning.overview.budget') },
    { value: 'metas', label: this.i18n.t('planning.overview.goals') },
  ]);
  readonly metasDeAhorro = computed<readonly MetaDeAhorro[]>(() => {
    const locale = this.store.preferences().locale;
    const vacaciones = vistaDeMeta({
      actual: this.sim.metaAhorroInicial(),
      total: this.sim.metaMonto(),
      fechaObjetivo: this.sim.metaFecha(),
      locale,
    });
    const inversion = vistaDeMeta({
      actual: this.sim.valorInvertido(),
      total: this.sim.inversion().valorFinal,
      fechaObjetivo: this.sim.inversionFecha(),
      locale,
    });
    return [
      {
        clave: 'vacaciones',
        nombre: this.i18n.t('planning.tab.vacation'),
        icono: 'travel',
        tinte: 'bg-info-soft text-primary',
        color: 'var(--primary)',
        actual: this.money(this.sim.metaAhorroInicial()),
        total: this.money(this.sim.metaMonto()),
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
        actual: this.money(this.sim.valorInvertido()),
        total: this.money(this.sim.inversion().valorFinal),
        porcentaje: inversion.porcentaje,
        definida: inversion.definida,
        completa: inversion.completa,
        faltan: this.money(inversion.faltan),
        fecha: inversion.fecha,
      },
    ];
  });

  readonly adelantoDelSimulador = computed(() => {
    const mes = this.sim.escenario().mesSinDeudas;
    if (!this.sim.hayDeudas() || mes === null) return null;
    return this.i18n.t('planning.sim.entry.debtFree', { month: this.sim.etiquetaDeMes(mes) });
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
  readonly planningTab = signal<PestanaDePlanificacion>('Deudas');
  private readonly urlDePlanificacion = sincronizarConLaUrl('objetivo', this.planningTab, 'Deudas', (v) =>
    (this.planningTabs as readonly string[]).includes(v),
  );
  private readonly sincronizarPestana = effect(() => this.sim.pestana.set(this.planningTab()));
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
    etiquetas: this.sim.etiquetas(),
    dinero: (valor) => this.store.money(valor),
    t: (clave, params) => this.i18n.t(clave, params),
  }));

  readonly nombreDeEscenario = signal('');
  guardarEscenario(): void {
    this.sim.guardarEscenario(this.nombreDeEscenario());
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
    return this.paraPantalla(conVista(opcion, this.sim.vista()));
  }
  private paraPantalla(opcion: ChartOption): ChartOption {
    return this.movil() ? adaptarGraficaAMovil(opcion, { compactar: (valor) => this.compactMoney(valor) }) : opcion;
  }

  readonly gruposDeVista = computed<readonly GrupoDeMenuDeGrafica[]>(() => [
    {
      titulo: this.i18n.t('planning.sim.view.label'),
      opciones: this.vistas(),
      valor: this.sim.vista(),
      cambiar: (valor) => this.sim.vista.set(valor as VistaDeGrafica),
    },
  ]);
  readonly gruposDeComparacion = computed<readonly GrupoDeMenuDeGrafica[]>(() => [
    ...this.gruposDeVista(),
    {
      titulo: this.i18n.t('planning.sim.compare.measure'),
      opciones: this.medidas(),
      valor: this.sim.medidaDeComparacion(),
      cambiar: (valor) => this.sim.medidaDeComparacion.set(valor as MedidaDeComparacion),
    },
  ]);

  readonly graficaDeSaldos = computed(() =>
    this.conVista(saldosEnElTiempo(this.sim.base(), this.sim.escenario(), this.sim.eventos(), this.entorno())),
  );
  readonly graficaMesAMes = computed(() =>
    this.conVista(mesAMes(this.sim.escenario(), this.sim.flujoMensual(), this.entorno(), this.sim.recorte())),
  );
  readonly graficaDeComparacion = computed(() =>
    this.conVista(
      comparacionDeEscenarios(this.sim.escenariosAComparar(), this.sim.medidaDeComparacion(), this.entorno()),
    ),
  );
  readonly graficaDeCuotas = computed(() => this.conVista(cuotasPorMes(this.sim.escenario(), this.entorno())));
  readonly graficaDeIntereses = computed(() =>
    this.paraPantalla(interesesComparados(this.sim.base(), this.sim.escenario(), this.entorno())),
  );
  readonly graficaDeLineaDeTiempo = computed(() =>
    this.paraPantalla(lineaDeTiempoDeDeudas(this.sim.base(), this.sim.escenario(), this.entorno())),
  );
  readonly graficaDeMapa = computed(() =>
    this.paraPantalla(mapaDeDeudas(this.sim.deudasDelEscenario(), this.entorno())),
  );
  readonly graficaDeFlujo = computed(() =>
    this.conVista(flujoYMeta(this.sim.escenario(), this.sim.metaMonto(), this.entorno())),
  );
  readonly graficaDeInversion = computed(() =>
    this.conVista(
      crecimientoDeInversion(this.sim.inversion(), { ...this.entorno(), etiquetas: this.sim.etiquetasDeInversion() }),
    ),
  );

  readonly metricas = computed<Metrica[]>(() => {
    const t = (clave: string, params?: Record<string, string | number>) => this.i18n.t(clave, params);
    const sim = this.sim;
    switch (this.planningTab()) {
      case 'Compra': {
        const serie = sim.serieDeLaCompra();
        return [
          {
            label: t('planning.sim.metric.purchaseInstallment'),
            ...cifraDeMetrica(sim.cuotaDeLaCompra(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.purchaseInstallmentHint', { n: sim.compraCuotas() }),
          },
          {
            label: t('planning.sim.metric.purchaseInterest'),
            ...cifraDeMetrica(serie?.interesTotal ?? 0, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.purchaseInterestHint'),
          },
          {
            label: t('planning.sim.metric.minFreeCash'),
            ...cifraDeMetrica(sim.flujoLibreMinimo(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.versus', { amount: this.money(sim.flujoLibreMinimoBase()) }),
            tono: sim.flujoLibreMinimo() < 0 ? 'mal' : 'bien',
          },
          {
            label: t('planning.sim.metric.purchaseEnds'),
            value: sim.etiquetaDeMes(serie?.mesFinal ?? null),
            hint: t('planning.sim.metric.purchaseEndsHint'),
          },
        ];
      }
      case 'Vacaciones':
        return [
          {
            label: t('planning.sim.metric.goal'),
            ...cifraDeMetrica(sim.metaMonto(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.goalHint', { n: sim.mesesAlaMeta() }),
          },
          {
            label: t('planning.sim.metric.goalMissing'),
            ...cifraDeMetrica(sim.faltaParaLaMeta(), (valor) => this.money(valor)),
            hint:
              sim.faltaParaLaMeta() === 0
                ? t('planning.sim.metric.goalMissingDone')
                : t('planning.sim.metric.goalHint', { n: sim.mesesAlaMeta() }),
          },
          {
            label: t('planning.sim.metric.neededSaving'),
            ...cifraDeMetrica(sim.aporteNecesarioMeta(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.neededSavingHint'),
          },
          {
            label: t('planning.sim.metric.avgFreeCash'),
            ...cifraDeMetrica(sim.flujoLibrePromedio(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.avgFreeCashHint'),
            tono: sim.flujoLibrePromedio() >= sim.aporteNecesarioMeta() ? 'bien' : 'mal',
          },
          {
            label: t('planning.sim.metric.goalReached'),
            value: sim.etiquetaDeMes(sim.escenario().mesDeMeta),
            hint: t('planning.sim.metric.goalReachedHint'),
          },
        ];
      case 'Inversión': {
        const inversion = sim.inversion();
        return [
          {
            label: t('planning.sim.metric.finalValue'),
            ...cifraDeMetrica(inversion.valorFinal, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.finalValueHint', { n: sim.mesesDeInversion() }),
          },
          {
            label: t('planning.sim.metric.contributed'),
            ...cifraDeMetrica(inversion.aportadoFinal, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.contributedHint'),
          },
          {
            label: t('planning.sim.metric.yield'),
            ...cifraDeMetrica(inversion.rendimiento, (valor) => this.money(valor)),
            hint: t('planning.sim.metric.yieldHint', { rate: sim.inversionTasa() }),
            tono: 'bien',
          },
        ];
      }
      default:
        return [
          {
            label: t('planning.sim.metric.totalDebt'),
            ...cifraDeMetrica(sim.deudaTotal(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.monthlyNow', { amount: this.money(sim.cuotaDelPrimerMes()) }),
          },
          {
            label: t('planning.sim.metric.debtFree'),
            value: sim.etiquetaDeMes(sim.escenario().mesSinDeudas),
            hint: t('planning.sim.metric.withoutChanges', { month: sim.etiquetaDeMes(sim.base().mesSinDeudas) }),
          },
          {
            label: t('planning.sim.metric.interestSaved'),
            ...cifraDeMetrica(sim.interesAhorrado(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.interestTotal', { amount: this.money(sim.escenario().interesTotal) }),
            tono: sim.interesAhorrado() >= 0 ? 'bien' : 'mal',
          },
          {
            label: t('planning.sim.metric.neededPayment'),
            ...cifraDeMetrica(sim.cuotaNecesaria(), (valor) => this.money(valor)),
            hint: t('planning.sim.metric.neededPaymentHint', { n: sim.mesesAlObjetivo() }),
          },
        ];
    }
  });
}
