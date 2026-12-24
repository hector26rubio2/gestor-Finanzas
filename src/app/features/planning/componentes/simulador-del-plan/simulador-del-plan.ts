import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { estadoConCierreAutomatico } from '../../dominio/historial-del-plan';
import { PlanningFachada } from '../../planning.fachada';
import { CentroDePlanificacionComponent } from '../centro-de-planificacion';
import type { ObjetivoDeEjecucion } from '../ejecucion-del-plan.api';
import { GraficasDelSimuladorComponent } from '../graficas-del-simulador/graficas-del-simulador';
import { MetricasDelSimuladorComponent } from '../metricas-del-simulador/metricas-del-simulador';
import { ParametrosDelSimuladorComponent } from '../parametros-del-simulador/parametros-del-simulador';
import { PlanEscenariosComponent } from '../plan-escenarios/plan-escenarios';
import { SeccionDelPlanComponent } from '../seccion-del-plan/seccion-del-plan';
import { SeguimientoDeEjecucionComponent } from '../seguimiento-de-ejecucion';
import { SelectorDeObjetivoComponent } from '../selector-de-objetivo/selector-de-objetivo';

@Component({
  selector: 'fin-simulador-del-plan',
  imports: [
    CentroDePlanificacionComponent,
    GraficasDelSimuladorComponent,
    HlmButton,
    IconComponent,
    MetricasDelSimuladorComponent,
    ParametrosDelSimuladorComponent,
    PlanEscenariosComponent,
    SeccionDelPlanComponent,
    SeguimientoDeEjecucionComponent,
    SelectorDeObjetivoComponent,
  ],
  host: { class: 'grid min-w-0 content-start gap-3.5', 'data-slot': 'panel-simulador' },
  template: `
    <header
      class="min-w-0 rounded-card bg-card p-3 shadow-card"
      [class]="movil() ? 'grid gap-3' : 'flex flex-wrap items-center gap-2'"
      data-slot="barra-planificacion"
    >
      <fin-selector-de-objetivo
        class="min-w-0 flex-1"
        [ultra]="!movil()"
        [accionesCompactas]="enTableta()"
        [barraDosFilas]="enTableta()"
        [estadoUltrawide]="estado()"
        [planInicial]="retorno()?.plan"
      />
      @if (f.ejecucion.puedeCrear() && f.visiblePlanningTabs().length) {
        <button
          #publicar
          hlmBtn
          type="button"
          class="min-h-11 gap-2 rounded-xl px-4 font-semibold"
          data-slot="publicar-plan"
          [disabled]="planCargando()"
          (click)="publicarPlan()"
        >
          <fin-icon name="upload" />{{ i18n.t('planning.publish') }}
        </button>
      }
    </header>
    @if (f.visiblePlanningTabs().length) {
      @if (f.seccion() === 'escenarios') {
        <fin-plan-escenarios
          [apilado]="movil() || vertical()"
          [listo]="!movil() && !fuente.cargando()"
          [instantanea]="centro()?.instantaneaDeDeuda() ?? null"
        />
      }
      <div [hidden]="f.seccion() === 'escenarios'" class="grid min-w-0 gap-3.5">
        @if (movil()) {
          <details open class="min-w-0 rounded-card bg-card shadow-card">
            <summary
              class="flex min-h-12 cursor-pointer items-center px-4 text-base font-bold focus-visible:outline-2 focus-visible:outline-ring"
            >
              {{ i18n.t(tituloDelObjetivo()) }}
            </summary>
            <div class="min-w-0 px-4 pb-4"><fin-parametros-del-simulador data-tour="planificacion-parametros" /></div>
          </details>
          <fin-metricas-del-simulador [columnas]="1" [filasCompactas]="true" />
        }
        <fin-centro-de-planificacion
          #lienzo
          [class]="
            movil()
              ? ''
              : vertical()
                ? 'h-auto! [&>div]:h-auto! [&>div]:grid-cols-1! [&_[data-slot=lienzo-proyeccion]]:overflow-visible! [&_[data-slot=decision-del-mes]]:overflow-visible!'
                : 'h-[max(34rem,calc(100dvh-14rem))]!'
          "
          [retorno]="retorno()"
          [compacto]="f.dispositivo() !== 'ultra'"
          [barraTableta]="enTableta()"
          [horizontalTableta]="horizontal()"
          [abrirEnSeguimiento]="desdeCalendario()"
          (salidaAlCalendario)="guardarBorrador($event)"
        >
          <fin-seguimiento-de-ejecucion
            data-ejecucion-plan
            [tipo]="objetivoDeEjecucion()"
            [planId]="planGuardado()"
            [candidatas]="accionesPrevistas()"
            [activo]="lienzo.seguimientoVisible()"
            [enfocarAlPublicar]="movil()"
            (publicacionCerrada)="volverAPublicar()"
          />
          @if (!movil()) {
            <section
              class="grid min-w-0 content-start gap-3.5"
              data-slot="panel-parametros"
              [attr.aria-label]="i18n.t('planning.parametersLabel')"
            >
              <fin-seccion-del-plan
                [titulo]="i18n.t(tituloDelObjetivo())"
                [compacta]="horizontal() && f.planningTab() === 'Inversión'"
                [plegable]="true"
                [spartan]="true"
                [abierta]="true"
              >
                <fin-parametros-del-simulador
                  [ultra]="true"
                  [horizontalTableta]="horizontal()"
                  data-tour="planificacion-parametros"
                />
              </fin-seccion-del-plan>
              <fin-seccion-del-plan [titulo]="i18n.t('planning.hub.details')" [plegable]="true" [spartan]="true">
                <fin-metricas-del-simulador
                  [columnas]="2"
                  [filasCompactas]="enTableta() && f.sufijo(f.planningTab()) === 'debt'"
                  [metricasVerificadas]="lienzo.metricasVerificadas()"
                  [instantaneaDeDeuda]="lienzo.instantaneaDeDeuda()"
                />
              </fin-seccion-del-plan>
            </section>
          }
        </fin-centro-de-planificacion>
        @if (movil()) {
          <details class="min-w-0 rounded-card bg-card shadow-card">
            <summary
              class="flex min-h-12 cursor-pointer items-center px-4 text-base font-bold focus-visible:outline-2 focus-visible:outline-ring"
            >
              {{ i18n.t('planning.hub.simulatorCharts') }}
            </summary>
            <div class="min-w-0 px-2 pb-2"><fin-graficas-del-simulador [columnas]="1" /></div>
          </details>
          <p class="text-xs text-muted-foreground">{{ i18n.t('planning.disclaimer') }}</p>
        }
      </div>
    }
  `,
})
export class SimuladorDelPlanComponent {
  readonly orientacionTableta = input<'vertical' | 'horizontal' | null>(null);
  protected readonly f = inject(PlanningFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly movil = this.f.movil;
  protected readonly enTableta = computed(() => this.orientacionTableta() !== null);
  protected readonly horizontal = computed(() => this.orientacionTableta() === 'horizontal');
  protected readonly vertical = computed(() => this.orientacionTableta() === 'vertical');
  protected readonly fuente = this.f.liquidez;
  private readonly selector = viewChild(SelectorDeObjetivoComponent);
  protected readonly centro = viewChild(CentroDePlanificacionComponent);
  private readonly seguimiento = viewChild(SeguimientoDeEjecucionComponent);
  private readonly publicar = viewChild<ElementRef<HTMLButtonElement>>('publicar');
  private readonly injector = inject(Injector);
  private readonly params = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly desdeCalendario = computed(() => this.params()?.get('seguimiento') === 'ejecucion');
  protected readonly retorno = signal(this.f.retornoDelCalendario);
  protected readonly objetivoDeEjecucion = computed(() => this.f.tipoDePlan() as ObjetivoDeEjecucion);
  protected readonly tituloDelObjetivo = computed(() => 'planning.sim.title.' + this.f.sufijo(this.f.planningTab()));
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
    if (!retorno) return;
    if (this.f.visiblePlanningTabs().includes(retorno.objetivo)) this.f.planningTab.set(retorno.objetivo);
    this.f.restaurar(retorno.estado);
  }

  protected publicarPlan(): void {
    if (this.planCargando()) return;
    this.f.seccion.set('simulador');
    this.centro()?.abrirSeguimiento();
    this.seguimiento()?.abrirPublicacion();
  }

  protected volverAPublicar(): void {
    if (!this.movil()) return;
    afterNextRender(() => this.publicar()?.nativeElement.focus(), { injector: this.injector });
  }

  protected guardarBorrador(ubicacion: { mes: string; semana: string }): void {
    this.f.borradorEntreVistas.guardar({
      ...ubicacion,
      estado: this.f.estado(),
      objetivo: this.f.planningTab(),
      plan: this.selector()?.estadoDelSelector(),
    });
  }
}
