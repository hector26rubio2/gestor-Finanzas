import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCard } from '@spartan-ng/helm/card';
import { I18nService } from '@core/i18n';
import { P } from '@core/session';
import { AppStore, CAPABILITIES } from '@core/state';
import { BudgetsStore, crearGastoPorCategoria, rangoDelMes } from '@features/budgets';
import { filasDePresupuesto } from '@shared/presupuestos';
import { tasaDeAhorro } from '@shared/resumen-del-periodo';
import { compactMoney } from '@shared/utils';
import { BarraDeAvanceComponent } from '@ui/barra-de-avance';
import { ChartCardComponent, ChartThemeService, barrasConSaldo } from '@ui/chart';
import { EmptyStateComponent } from '@ui/empty-state';
import { IconComponent } from '@ui/icon';
import { KpiComponent } from '@ui/kpi';
import { KpiGridComponent } from '@ui/kpi-grid';
import { SkeletonComponent } from '@ui/skeleton';
import { CategoryListComponent } from '../widgets/category-list/category-list';
import { DatosDelTablero } from '../dashboard-datos';
import { DashboardPeriodo } from '../periodo/dashboard-periodo';
import { ResumenAgendaComponent } from './agenda/agenda';
import { ResumenDeudoresComponent } from './deudores/deudores';
import { tramosDirectos, tramosSemanales, variacionPorcentual } from './resumen-calculos';
import { visualesDelResumen } from './resumen-visuales';
import { ResumenTarjetasComponent } from './tarjetas/tarjetas';

const PRESUPUESTOS_VISIBLES = 5;

@Component({
  selector: 'fin-resumen',
  imports: [
    BarraDeAvanceComponent,
    CategoryListComponent,
    ChartCardComponent,
    EmptyStateComponent,
    HlmButton,
    HlmCard,
    IconComponent,
    KpiComponent,
    KpiGridComponent,
    ResumenAgendaComponent,
    ResumenDeudoresComponent,
    ResumenTarjetasComponent,
    RouterLink,
    SkeletonComponent,
  ],
  templateUrl: './resumen.html',
  host: { class: 'flex min-w-0 flex-col gap-4', 'data-slot': 'resumen' },
})
export class ResumenComponent {
  readonly datos = input.required<DatosDelTablero>();

  readonly store = inject(AppStore);
  readonly i18n = inject(I18nService);
  readonly P = P;
  private readonly caps = inject(CAPABILITIES);
  private readonly periodo = inject(DashboardPeriodo);
  private readonly tema = inject(ChartThemeService);
  readonly presupuestos = inject(BudgetsStore);

  readonly verKpis = computed(() => ({
    ingresos: this.caps.allows(P.dashboard.kpi.ingresos),
    gastos: this.caps.allows(P.dashboard.kpi.gastos),
    balance: this.caps.allows(P.dashboard.kpi.balance),
  }));
  readonly visuales = computed(() => visualesDelResumen((permiso) => this.caps.allows(permiso)));
  readonly puedeEditarPresupuestos = computed(() => this.caps.allows(P.cuentas.categorias.editar));

  private readonly previo = computed(() => {
    const historial = this.datos().historial();
    return historial.length > 1 ? historial[historial.length - 2] : null;
  });
  readonly tasaDeAhorro = computed(() => {
    const tasa = this.datos().resumen().tasaDeAhorro;
    return tasa === null ? null : Math.round(tasa);
  });
  private readonly tasaPrevia = computed(() => {
    const previo = this.previo();
    const tasa = previo ? tasaDeAhorro(previo.income, previo.net) : null;
    return tasa === null ? null : Math.round(tasa);
  });
  readonly cambioDeLaTasa = computed(() => {
    const actual = this.tasaDeAhorro();
    const previa = this.tasaPrevia();
    return actual === null || previa === null ? null : variacionPorcentual(actual, previa);
  });
  readonly cambioDeIngresos = computed(() => variacionPorcentual(this.datos().income(), this.previo()?.income ?? null));
  readonly cambioDeGastos = computed(() => variacionPorcentual(this.datos().expense(), this.previo()?.expense ?? null));
  readonly cambioDelNeto = computed(() => variacionPorcentual(this.datos().net(), this.previo()?.net ?? null));

  readonly cargandoSinDatos = computed(() => this.datos().cargandoPeriodo() && !this.datos().movements().length);

  readonly tramos = computed(() => {
    const datos = this.datos();
    const puntos = datos.timeline();
    return this.periodo.scale() === 'month'
      ? tramosSemanales(puntos, (inicio, fin) => this.i18n.t('summary.flow.week', { start: inicio, end: fin }))
      : tramosDirectos(puntos);
  });
  readonly tituloDelFlujo = computed(() =>
    this.i18n.t(this.periodo.scale() === 'month' ? 'summary.flow.title' : 'summary.flow.titleDirect'),
  );
  readonly graficaDelFlujo = computed(() => {
    const tramos = this.tramos();
    return barrasConSaldo(
      this.tema.palette(),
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

  private readonly mesDelPresupuesto = computed(() => rangoDelMes(this.periodo.anchor()));
  private readonly gastoDelMes = crearGastoPorCategoria(this.mesDelPresupuesto);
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
      gastoPorCategoria: this.gastoDelMes.gastoPorCategoria(),
      monedaBase: this.store.baseCurrency(),
    }).filter((fila) => fila.estado !== null),
  );
  readonly presupuestosVisibles = computed(() => this.filasDePresupuestos().slice(0, PRESUPUESTOS_VISIBLES));
  readonly presupuestosOcultos = computed(() => Math.max(0, this.filasDePresupuestos().length - PRESUPUESTOS_VISIBLES));

  constructor() {
    if (this.visuales().presupuestos) void this.presupuestos.asegurarCarga();
  }

  dinero(valor: number): string {
    return this.store.money(valor);
  }
}
