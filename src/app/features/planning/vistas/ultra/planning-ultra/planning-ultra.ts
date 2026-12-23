import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { SeguimientoDeEjecucionComponent } from '../../../componentes/seguimiento-de-ejecucion';
import type { ObjetivoDeEjecucion } from '../../../componentes/ejecucion-del-plan.api';
import { Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { IconComponent } from '@ui/icon';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { CentroDePlanificacionComponent } from '../../../componentes/centro-de-planificacion';
import { SeccionDelPlanComponent } from '../../../componentes/seccion-del-plan/seccion-del-plan';
import { estadoConCierreAutomatico } from '../../../dominio/historial-del-plan';
import { PlanningFachada } from '../../../planning.fachada';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-planning-ultra',
  imports: [
    HlmButton,
    HlmTooltip,
    IconComponent,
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
        <div
          class="items-center gap-2"
          [class]="orientacionTableta() ? 'grid grid-cols-[minmax(0,1fr)_auto_auto]' : 'flex flex-wrap'"
        >
          <fin-selector-de-objetivo
            class="min-w-0 flex-1"
            [ultra]="true"
            [accionesCompactas]="orientacionTableta() !== null"
            [barraDosFilas]="orientacionTableta() !== null"
            [estadoUltrawide]="estado()"
            [planInicial]="retorno()?.plan"
          />
          @if (horizontalEnTableta()) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="icon"
              class="size-11 shrink-0"
              (click)="alternarPanel()"
              data-slot="plegar-presupuesto"
              [attr.aria-expanded]="panel()"
              aria-controls="plan-ultra-panel"
              [attr.aria-label]="etiquetaPresupuesto()"
              [hlmTooltip]="etiquetaPresupuesto()"
            >
              <fin-icon name="wallet" aria-hidden="true" />
            </button>
          }
          @if (ejecucionApi.puedeCrear() && f.visiblePlanningTabs().length) {
            @if (orientacionTableta()) {
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="icon"
                class="size-11 shrink-0"
                data-slot="publicar-plan-compacto"
                aria-label="Publicar plan"
                hlmTooltip="Publicar plan"
                [disabled]="planCargando()"
                (click)="publicarPlan()"
              >
                <fin-icon name="upload" aria-hidden="true" />
              </button>
            } @else {
              <button hlmBtn type="button" variant="outline" [disabled]="planCargando()" (click)="publicarPlan()">
                Publicar plan
              </button>
            }
          }
        </div>
      </header>
      <div
        class="grid min-h-0 min-w-0 gap-3"
        [class]="verticalEnTableta() ? 'grid-cols-1 grid-rows-[auto_auto] content-start overflow-y-auto' : ''"
        [style.grid-template-columns]="
          verticalEnTableta()
            ? null
            : panel()
              ? orientacionTableta()
                ? 'minmax(13rem, 22%) minmax(0, 1fr)'
                : 'minmax(16rem, 20%) minmax(0, 1fr)'
              : horizontalEnTableta()
                ? 'minmax(0, 1fr)'
                : '3rem minmax(0, 1fr)'
        "
      >
        <aside
          class="flex min-h-0 min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-2"
          data-slot="columna-presupuestos"
          [class]="horizontalEnTableta() && !panel() ? 'hidden!' : ''"
        >
          @if (!horizontalEnTableta()) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              size="sm"
              (click)="alternarPanel()"
              data-slot="plegar-presupuesto"
              [attr.aria-expanded]="panel()"
              aria-controls="plan-ultra-panel"
              [attr.aria-label]="i18n.t(panel() ? 'planning.ultra.collapse' : 'planning.ultra.expand')"
            >
              <span aria-hidden="true">{{ panel() ? '‹' : '›' }}</span>
              @if (panel() || verticalEnTableta()) {
                {{ i18n.t('planning.overview.budget') }}
              }
            </button>
          }
          <div
            id="plan-ultra-panel"
            [hidden]="!panel()"
            class="min-h-0 min-w-0 max-w-full overflow-y-auto"
            [class]="verticalEnTableta() ? 'max-h-[min(70dvh,42rem)]' : ''"
          >
            <section class="min-w-0" data-slot="panel-presupuestos">
              <fin-seccion-del-plan
                [titulo]="i18n.t('planning.overview.budget')"
                [resumen]="f.money(f.presupuestos.resumen().gastado) + ' / ' + f.money(f.presupuestos.resumen().limite)"
                [plegable]="true"
                [spartan]="true"
              >
                <p class="text-xs text-muted-foreground">{{ i18n.t('planning.hub.realBudget') }}</p>
                <fin-presupuestos-del-plan [columnas]="1" [orientacionTableta]="orientacionTableta()" />
              </fin-seccion-del-plan>
            </section>
            <section class="mt-2 min-w-0" data-slot="panel-metas">
              <fin-seccion-del-plan
                [titulo]="i18n.t('planning.overview.goals')"
                [plegable]="true"
                [spartan]="true"
                [abierta]="true"
              >
                <fin-metas-del-plan
                  [ultra]="true"
                  [tableta]="orientacionTableta() !== null"
                  [carruselTableta]="verticalEnTableta()"
                />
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
              [compacto]="compacto()"
              [barraTableta]="orientacionTableta() !== null"
              [horizontalTableta]="horizontalEnTableta()"
              [class]="
                verticalEnTableta()
                  ? 'h-auto! [&>div]:h-auto! [&>div]:grid-cols-1! [&_[data-slot=lienzo-proyeccion]]:overflow-visible! [&_[data-slot=decision-del-mes]]:overflow-visible!'
                  : ''
              "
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
                  [compacta]="horizontalEnTableta() && f.planningTab() === 'Inversión'"
                  [plegable]="true"
                  [spartan]="true"
                  [abierta]="true"
                >
                  <fin-parametros-del-simulador
                    [ultra]="true"
                    [horizontalTableta]="horizontalEnTableta()"
                    data-tour="planificacion-parametros"
                  />
                </fin-seccion-del-plan>
                <fin-seccion-del-plan [titulo]="i18n.t('planning.hub.details')" [plegable]="true" [spartan]="true">
                  <fin-metricas-del-simulador
                    [columnas]="2"
                    [filasCompactas]="orientacionTableta() !== null && f.sufijo(f.planningTab()) === 'debt'"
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
  host: {
    class: 'block h-full min-h-0 min-w-0',
    '[attr.data-slot]': "compacto() ? 'planificacion-compartida-compacta' : 'planificacion-ultra'",
  },
})
export class PlanningUltraComponent {
  readonly compacto = input(false);
  readonly orientacionTableta = input<'vertical' | 'horizontal' | null>(null);
  protected readonly horizontalEnTableta = computed(() => this.orientacionTableta() === 'horizontal');
  protected readonly etiquetaPresupuesto = computed(() =>
    this.i18n.t(this.panel() ? 'planning.ultra.collapse' : 'planning.ultra.expand'),
  );
  protected readonly verticalEnTableta = computed(() => this.orientacionTableta() === 'vertical');
  protected readonly f = inject(PlanningFachada);
  private readonly borradorEntreVistas = this.f.borradorEntreVistas;
  private readonly selector = viewChild(SelectorDeObjetivoComponent);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly desdeCalendario = computed(() => this.params()?.get('seguimiento') === 'ejecucion');
  private readonly centro = viewChild(CentroDePlanificacionComponent);
  private readonly seguimiento = viewChild(SeguimientoDeEjecucionComponent);
  protected readonly ejecucionApi = this.f.ejecucion;
  protected readonly objetivoDeEjecucion = computed(() => this.f.tipoDePlan() as ObjetivoDeEjecucion);
  protected readonly planCargando = computed(() => this.selector()?.cargandoPlan() ?? false);
  protected readonly planGuardado = computed(() => this.selector()?.planPropioGuardado() ?? '');
  protected readonly retorno = signal(this.borradorEntreVistas.recuperar());

  protected publicarPlan(): void {
    if (this.planCargando()) return;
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
  private readonly fuente = this.f.liquidez;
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
  protected readonly accionesPrevistas = computed(() => this.fuente.accionesPublicables(this.planGuardado()));
  private readonly panelEnEscritorio = signal(true);
  private readonly panelEnTableta = signal(false);
  protected readonly panel = computed(() =>
    this.orientacionTableta() ? this.panelEnTableta() : this.panelEnEscritorio(),
  );

  protected alternarPanel(): void {
    (this.orientacionTableta() ? this.panelEnTableta : this.panelEnEscritorio).update((abierto) => !abierto);
  }
}
