import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { SeguimientoDeEjecucionComponent } from '../../../componentes/seguimiento-de-ejecucion';
import { EjecucionDelPlanApi, type ObjetivoDeEjecucion } from '../../../componentes/ejecucion-del-plan.api';
import { prepararAccionesDelPlan } from '../../../dominio/acciones-previstas-del-plan';
import { BorradorEntreVistasServicio } from '../../../borrador-entre-vistas';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { CentroDePlanificacionComponent } from '../../../componentes/centro-de-planificacion';
import { SeccionDelPlanComponent } from '../../../componentes/seccion-del-plan/seccion-del-plan';
import { FuentesDeLiquidez } from '../../../dominio/fuentes-de-liquidez';
import { estadoConCierreAutomatico } from '../../../dominio/historial-del-plan';
import { PlanningFachada } from '../../../planning.fachada';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-planning-ultra',
  providers: [{ provide: FuentesDeLiquidez, useFactory: () => new FuentesDeLiquidez() }],
  imports: [
    HlmButton,
    SeguimientoDeEjecucionComponent,
    CentroDePlanificacionComponent,
    SeccionDelPlanComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div class="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
      <header class="min-w-0 rounded-xl border border-border bg-card px-3 py-2" data-slot="barra-planificacion">
        <div class="flex flex-wrap items-center gap-2">
          <fin-selector-de-objetivo
            class="min-w-0 flex-1"
            [ultra]="true"
            [estadoUltrawide]="estado()"
            [planInicial]="retorno()?.plan"
          />
          @if (ejecucionApi.puedeCrear() && f.visiblePlanningTabs().length) {
            <button hlmBtn type="button" variant="outline" (click)="publicarPlan()">Publicar plan</button>
          }
        </div>
      </header>
      <div
        class="grid min-h-0 min-w-0 gap-3"
        [style.grid-template-columns]="panel() ? 'minmax(16rem, 20%) minmax(0, 1fr)' : '3rem minmax(0, 1fr)'"
      >
        <aside
          class="flex min-h-0 min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2"
          data-slot="columna-presupuestos"
        >
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="sm"
            (click)="panel.set(!panel())"
            data-slot="plegar-presupuesto"
            [attr.aria-expanded]="panel()"
            aria-controls="plan-ultra-panel"
            [attr.aria-label]="i18n.t(panel() ? 'planning.ultra.collapse' : 'planning.ultra.expand')"
          >
            <span aria-hidden="true">{{ panel() ? '‹' : '›' }}</span>
            @if (panel()) {
              {{ i18n.t('planning.overview.budget') }}
            }
          </button>
          <div id="plan-ultra-panel" [hidden]="!panel()" class="min-h-0 overflow-y-auto">
            <section class="min-w-0" data-slot="panel-presupuestos">
              <fin-seccion-del-plan
                [titulo]="i18n.t('planning.overview.budget')"
                [resumen]="f.money(f.presupuestos.resumen().gastado) + ' / ' + f.money(f.presupuestos.resumen().limite)"
                [plegable]="true"
                [spartan]="true"
              >
                <p class="text-xs text-muted-foreground">{{ i18n.t('planning.hub.realBudget') }}</p>
                <fin-presupuestos-del-plan [columnas]="1" />
              </fin-seccion-del-plan>
            </section>
            <section class="mt-2 min-w-0" data-slot="panel-metas">
              <fin-seccion-del-plan
                [titulo]="i18n.t('planning.overview.goals')"
                [plegable]="true"
                [spartan]="true"
                [abierta]="true"
              >
                <fin-metas-del-plan [ultra]="true" />
              </fin-seccion-del-plan>
            </section>
          </div>
        </aside>
        <section
          class="min-h-0 min-w-0"
          data-slot="panel-simulador"
          [attr.aria-label]="i18n.t('planning.overview.advanced')"
        >
          @if (f.visiblePlanningTabs().length) {
            <fin-centro-de-planificacion
              #centro
              [retorno]="retorno()"
              [abrirEnSeguimiento]="desdeCalendario()"
              (salidaAlCalendario)="guardarBorrador($event)"
            >
              <fin-seguimiento-de-ejecucion
                data-ejecucion-plan
                [tipo]="objetivoDeEjecucion()"
                [planId]="planGuardado()"
                [candidatas]="accionesPrevistas()"
                [activo]="centro.seguimientoVisible()"
              />
              <section
                class="grid min-w-0 content-start gap-3.5"
                data-slot="panel-parametros"
                [attr.aria-label]="i18n.t('planning.parametersLabel')"
              >
                <fin-seccion-del-plan
                  [titulo]="i18n.t('planning.parametersLabel')"
                  [plegable]="true"
                  [spartan]="true"
                  [abierta]="true"
                >
                  <fin-parametros-del-simulador [ultra]="true" data-tour="planificacion-parametros" />
                </fin-seccion-del-plan>
                <fin-seccion-del-plan [titulo]="i18n.t('planning.hub.details')" [plegable]="true" [spartan]="true">
                  <fin-metricas-del-simulador
                    [columnas]="2"
                    [metricasVerificadas]="centro.metricasVerificadas()"
                    [instantaneaDeDeuda]="centro.instantaneaDeDeuda()"
                  />
                </fin-seccion-del-plan>
              </section>
            </fin-centro-de-planificacion>
          }
        </section>
      </div>
    </div>
  `,
  host: { class: 'block h-full min-h-0 min-w-0', 'data-slot': 'planificacion-ultra' },
})
export class PlanningUltraComponent {
  protected readonly f = inject(PlanningFachada);
  private readonly borradorEntreVistas = inject(BorradorEntreVistasServicio);
  private readonly selector = viewChild(SelectorDeObjetivoComponent);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly desdeCalendario = computed(() => this.params()?.get('seguimiento') === 'ejecucion');
  private readonly centro = viewChild(CentroDePlanificacionComponent);
  private readonly seguimiento = viewChild(SeguimientoDeEjecucionComponent);
  protected readonly ejecucionApi = inject(EjecucionDelPlanApi);
  protected readonly objetivoDeEjecucion = computed(() => this.f.tipoDePlan() as ObjetivoDeEjecucion);
  protected readonly planGuardado = computed(() => this.selector()?.planPropioGuardado() ?? '');
  protected readonly retorno = signal(this.borradorEntreVistas.recuperar());

  protected publicarPlan(): void {
    this.centro()?.abrirSeguimiento();
    this.seguimiento()?.abrirPublicacion();
  }

  constructor() {
    const retorno = this.retorno();
    if (retorno) {
      if (this.f.visiblePlanningTabs().includes(retorno.objetivo)) this.f.planningTab.set(retorno.objetivo);
      this.f.restaurar(retorno.estado);
    }
  }

  protected guardarBorrador(ubicacion: { mes: string; semana: string }): void {
    this.borradorEntreVistas.guardar({
      ...ubicacion,
      estado: this.f.estado(),
      objetivo: this.f.planningTab(),
      plan: this.selector()?.estadoDelSelector(),
    });
  }
  protected readonly i18n = inject(I18nService);
  private readonly fuente = inject(FuentesDeLiquidez);
  protected readonly estado = computed(() => {
    const estado = this.f.estado();
    if (!this.f.visiblePlanningTabs().length || this.fuente.cargando() || this.fuente.fuentesIncompletas())
      return estado;
    return estadoConCierreAutomatico(
      estado,
      this.f.hoy(),
      this.fuente.moneda(),
      this.fuente.mesesProyectados(),
      this.i18n.t('planning.health.autoVersion', { month: this.f.hoy().slice(0, 7) }),
    );
  });
  protected readonly accionesPrevistas = computed(() => {
    const tipo = this.objetivoDeEjecucion();
    const ahorro = tipo === 'plan.compras' || tipo === 'plan.vacaciones' ? this.fuente.objetivoDeAhorro() : null;
    const cdt = tipo === 'plan.inversiones' ? this.fuente.objetivoDeCdt() : null;
    return prepararAccionesDelPlan({
      planId: this.planGuardado(),
      moneda: this.fuente.moneda(),
      hoy: this.f.hoy(),
      pagos: tipo === 'plan.deudas' ? this.fuente.pagosDelObjetivo().meses : undefined,
      meta: ahorro
        ? {
            nombre: tipo === 'plan.compras' ? this.f.compraNombre() || 'Compra planificada' : 'Vacaciones',
            puntos: ahorro.puntos,
          }
        : undefined,
      cdt: cdt
        ? { nombre: 'Constituir CDT', puntos: cdt.puntos.map((p) => ({ id: p.id, constitucion: p.aporte })) }
        : undefined,
    });
  });
  protected readonly panel = signal(true);
}
