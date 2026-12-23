import { Component, computed, inject, signal, viewChild, afterNextRender, ElementRef, Injector } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { HlmButton } from '@spartan-ng/helm/button';
import { SeguimientoDeEjecucionComponent } from '../../../componentes/seguimiento-de-ejecucion';
import type { ObjetivoDeEjecucion } from '../../../componentes/ejecucion-del-plan.api';
import { estadoConCierreAutomatico } from '../../../dominio/historial-del-plan';
import { I18nService } from '@core/i18n';
import { HojaComponent } from '@ui/hoja';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { PlanningFachada } from '../../../planning.fachada';
import { CentroDePlanificacionComponent } from '../../../componentes/centro-de-planificacion';
import { GraficasDelSimuladorComponent } from '../../../componentes/graficas-del-simulador/graficas-del-simulador';
import { MetasDelPlanComponent } from '../../../componentes/metas-del-plan/metas-del-plan';
import { MetricasDelSimuladorComponent } from '../../../componentes/metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../../../componentes/parametros-del-simulador/parametros-del-simulador';
import { PresupuestosDelPlanComponent } from '../../../componentes/presupuestos-del-plan/presupuestos-del-plan';
import { SelectorDeObjetivoComponent } from '../../../componentes/selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'app-planning-movil',
  imports: [
    HojaComponent,
    HlmButton,
    SeguimientoDeEjecucionComponent,
    IconComponent,
    SegmentedComponent,
    CentroDePlanificacionComponent,
    GraficasDelSimuladorComponent,
    MetasDelPlanComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PresupuestosDelPlanComponent,
    SelectorDeObjetivoComponent,
  ],
  template: `
    <div class="flex items-center">
      <span
        class="inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-card px-3.5 text-sm font-semibold"
        data-slot="periodo"
      >
        <fin-icon name="calendar" class="[--icon-size:16px]" /><span class="block first-letter:uppercase">{{
          presupuestos.etiquetaDelMes()
        }}</span>
      </span>
    </div>
    <fin-segmented
      class="block"
      estilo="acento"
      [anchoCompleto]="true"
      [value]="f.vistaPrincipal()"
      [options]="f.opcionesPrincipales()"
      [ariaLabel]="i18n.t('planning.overview.label')"
      (valueChange)="f.vistaPrincipal.set($any($event))"
    />
    <button
      type="button"
      class="flex min-h-16 w-full items-center gap-3 rounded-card bg-card px-4 text-start shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      data-slot="abrir-simulador"
      (click)="f.simuladorAbierto.set(true)"
    >
      <span class="grid size-10 flex-none place-items-center rounded-xl bg-accent text-primary">
        <fin-icon name="planning" />
      </span>
      <span class="grid min-w-0 flex-1 gap-0.5 py-2">
        <span class="text-sm font-semibold">{{ i18n.t('planning.sim.entry.question') }}</span>
        @if (f.adelantoDelSimulador(); as adelanto) {
          <span class="truncate text-xs font-medium text-primary" data-slot="adelanto-del-simulador">{{
            adelanto
          }}</span>
        } @else {
          <span class="truncate text-xs text-muted-foreground">{{ i18n.t('planning.overview.advanced') }}</span>
        }
      </span>
      <fin-icon name="next" class="shrink-0 text-muted-foreground [--icon-size:18px]" />
    </button>
    @if (f.vistaPrincipal() === 'presupuesto') {
      <h2 class="sr-only">
        {{ i18n.t('planning.overview.budget') }} ·
        <span class="inline-block first-letter:uppercase">{{ presupuestos.etiquetaDelMes() }}</span>
      </h2>
      <fin-presupuestos-del-plan variante="movil" />
    } @else {
      <h2 class="sr-only">{{ i18n.t('planning.overview.goals') }}</h2>
      <fin-metas-del-plan variante="movil" />
    }
    <fin-hoja [(abierta)]="f.simuladorAbierto" [titulo]="i18n.t('planning.overview.advanced')">
      <div class="grid gap-4" data-slot="simulador-en-hoja">
        <fin-selector-de-objetivo [estadoUltrawide]="estado()" [planInicial]="retorno()?.plan" />
        @if (f.visiblePlanningTabs().length) {
          @if (f.ejecucion.puedeCrear()) {
            <button
              hlmBtn
              type="button"
              variant="outline"
              class="min-h-11 w-full"
              data-slot="publicar-plan-movil"
              #publicarMovil
              [disabled]="planCargando()"
              (click)="publicarPlan()"
            >
              Publicar plan
            </button>
          }
          <details open class="min-w-0 rounded-card border border-border bg-card">
            <summary
              class="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
            >
              {{ i18n.t('planning.parametersLabel') }}
            </summary>
            <div class="min-w-0 px-3 pb-3"><fin-parametros-del-simulador data-tour="planificacion-parametros" /></div>
          </details>
          <fin-metricas-del-simulador [columnas]="1" [filasCompactas]="true" />
          <fin-centro-de-planificacion
            #centro
            [compacto]="true"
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
              [enfocarAlPublicar]="true"
              (publicacionCerrada)="volverAPublicar()"
            />
          </fin-centro-de-planificacion>
          <details class="min-w-0 rounded-card border border-border bg-card">
            <summary
              class="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring"
            >
              {{ i18n.t('planning.hub.simulatorCharts') }}
            </summary>
            <div class="min-w-0 px-2 pb-2"><fin-graficas-del-simulador [columnas]="1" /></div>
          </details>
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </div>
    </fin-hoja>
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'planificacion-movil' },
})
export class PlanningMovilComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly presupuestos = inject(PlanningFachada).presupuestos;
  protected readonly i18n = inject(I18nService);
  private readonly selector = viewChild(SelectorDeObjetivoComponent);
  private readonly centro = viewChild(CentroDePlanificacionComponent);
  private readonly seguimiento = viewChild(SeguimientoDeEjecucionComponent);
  private readonly publicarMovil = viewChild<ElementRef<HTMLButtonElement>>('publicarMovil');
  private readonly injector = inject(Injector);
  private readonly fuente = this.f.liquidez;
  private readonly borradorEntreVistas = this.f.borradorEntreVistas;
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly desdeCalendario = computed(() => this.params()?.get('seguimiento') === 'ejecucion');
  protected readonly retorno = signal(this.borradorEntreVistas.recuperar());
  protected readonly objetivoDeEjecucion = computed(() => this.f.tipoDePlan() as ObjetivoDeEjecucion);
  protected readonly planCargando = computed(() => this.selector()?.cargandoPlan() ?? false);
  protected readonly planGuardado = computed(() => this.selector()?.planPropioGuardado() ?? '');
  protected readonly accionesPrevistas = computed(() => this.fuente.accionesPublicables(this.planGuardado()));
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
  constructor() {
    const retorno = this.retorno();
    if (retorno) {
      if (this.f.visiblePlanningTabs().includes(retorno.objetivo)) this.f.planningTab.set(retorno.objetivo);
      this.f.restaurar(retorno.estado);
      this.f.simuladorAbierto.set(true);
    } else if (this.desdeCalendario()) this.f.simuladorAbierto.set(true);
  }
  protected publicarPlan(): void {
    if (this.planCargando()) return;
    this.centro()?.abrirSeguimiento();
    this.seguimiento()?.abrirPublicacion();
  }
  protected volverAPublicar(): void {
    afterNextRender(() => this.publicarMovil()?.nativeElement.focus(), { injector: this.injector });
  }
  protected guardarBorrador(ubicacion: { mes: string; semana: string }): void {
    this.borradorEntreVistas.guardar({
      ...ubicacion,
      estado: this.f.estado(),
      objetivo: this.f.planningTab(),
      plan: this.selector()?.estadoDelSelector(),
    });
  }
}
