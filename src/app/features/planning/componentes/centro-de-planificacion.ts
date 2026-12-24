import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { TiraDePestanasDirective } from '@ui/tira-de-pestanas';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { SkeletonComponent } from '@ui/skeleton';
import { I18nService } from '@core/i18n';
import { ChartComponent, ChartThemeService, type ChartOption } from '@ui/chart';
import { PlanningFachada, type Metrica } from '../planning.fachada';
import {
  cierreDelMes,
  contextoDelMes,
  DIA,
  escalaTemporalDelPlan,
  fechasEnRango,
  franjaDelMes,
  inicioDelMes,
  type RangoTemporal,
} from '../dominio/escala-temporal-del-plan';
import {
  claveDeObjetivo,
  clavesDeMetricas,
  columnasDelObjetivo,
  curvasDelObjetivo,
  filasDelObjetivo,
  graficaDelObjetivo,
  lineasPrincipales,
  mensajeDelObjetivo,
  perfilDeObjetivo,
  type DatosDelObjetivo,
  type LineaDeObjetivo,
  type TextosDelObjetivo,
} from '../dominio/objetivo-del-plan';
import { mesMasAjustado } from '../dominio/liquidez-del-plan';
import { CategoriasDelPlanComponent } from './categorias-del-plan';
import { ExploradorDelPlanComponent } from './explorador-del-plan';
import { RepartoDelPlanComponent } from './reparto-del-plan';
import { SeguimientoDelPlanComponent } from './seguimiento-del-plan';
import { SeccionDelPlanComponent } from './seccion-del-plan/seccion-del-plan';

@Component({
  selector: 'fin-centro-de-planificacion',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    UiSelectComponent,
    HlmButton,
    HlmTabsImports,
    TiraDePestanasDirective,
    SkeletonComponent,
    ChartComponent,
    ExploradorDelPlanComponent,
    RepartoDelPlanComponent,
    SeguimientoDelPlanComponent,
    SeccionDelPlanComponent,
    CategoriasDelPlanComponent,
  ],
  host: { class: 'block min-w-0 min-h-0', '[class.h-full]': '!f.movil()', 'data-slot': 'centro-de-planificacion' },
  template: `
    @if (soloGrafica()) {
      <section
        class="min-w-0 rounded-xl border border-border bg-card p-3"
        data-slot="proyeccion-compacta"
        [attr.aria-busy]="fuente.cargando()"
      >
        @if (fuente.cargando()) {
          <div class="grid gap-2" role="status">
            <p class="text-sm text-muted-foreground">{{ t('loading') }}</p>
            <fin-skeleton tipo="grafica" />
          </div>
        } @else {
          <ng-container [ngTemplateOutlet]="proyeccionPrincipal" />
        }
      </section>
    } @else {
      <div
        class="grid min-h-0 min-w-0 gap-3"
        [class]="f.movil() ? 'grid-cols-1' : 'h-full grid-cols-[minmax(0,1.75fr)_minmax(17rem,1fr)]'"
      >
        <div
          class="min-h-0 min-w-0 rounded-xl border border-border bg-card px-4 py-3"
          data-slot="lienzo-proyeccion"
          [attr.aria-busy]="fuente.cargando()"
          [class.overflow-y-auto]="!vistaAcotada() && !f.movil()"
          [class.overflow-hidden]="vistaAcotada()"
          [class.flex]="vistaAcotada()"
          [class.flex-col]="vistaAcotada()"
        >
          <header role="presentation" class="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-base font-bold">{{ t('title') }}</h2>
              <p class="text-xs text-muted-foreground">{{ t('subtitle') }}</p>
            </div>
            <span class="rounded-md border border-border px-2 py-1 text-xs">{{
              t('currency', { currency: fuente.moneda() })
            }}</span>
          </header>
          @if (fuente.cargando()) {
            <div class="grid min-h-64 content-start gap-3 rounded-xl border border-border p-4" role="status">
              <p class="text-sm text-muted-foreground">{{ t('loading') }}</p>
              <fin-skeleton tipo="grafica" />
            </div>
          } @else {
            <dl
              class="mb-3 grid divide-border overflow-hidden rounded-xl border border-border bg-background/50"
              [class]="f.movil() ? 'grid-cols-1 divide-y' : 'grid-cols-3 divide-x'"
              data-slot="indicadores-planificacion"
              data-tour="planificacion-resultados"
            >
              <div class="flex min-w-0 flex-wrap content-center items-center justify-between gap-x-2 gap-y-1 px-3 py-2">
                <dt class="text-xs font-medium text-muted-foreground">{{ t('cashNow') }}</dt>
                <dd
                  class="min-w-0 break-words font-semibold leading-tight tabular-nums"
                  [class]="barraTableta() ? 'text-xs whitespace-nowrap' : compacto() ? 'text-sm' : 'text-lg'"
                >
                  {{ f.money(fuente.disponible()) }}
                </dd>
              </div>
              <div class="flex min-w-0 flex-wrap content-center items-center justify-between gap-x-2 gap-y-1 px-3 py-2">
                <dt class="text-xs font-medium text-muted-foreground">
                  {{ t('tightMonth') }}
                  <span class="block">{{ mesCorto(ajustado()?.id ?? '') }}</span>
                </dt>
                <dd
                  class="min-w-0 break-words font-semibold leading-tight tabular-nums"
                  [class]="barraTableta() ? 'text-xs whitespace-nowrap' : compacto() ? 'text-sm' : 'text-lg'"
                  [class.text-destructive]="(ajustado()?.saldoPropuesto ?? 0) < 0"
                >
                  {{ f.money(ajustado()?.saldoPropuesto ?? 0) }}
                </dd>
              </div>
              <div class="flex min-w-0 flex-wrap content-center items-center justify-between gap-x-2 gap-y-1 px-3 py-2">
                <dt class="text-xs font-medium text-muted-foreground">
                  {{ t('monthMargin') }}
                  <span class="block">{{ estadoDelMes() }}</span>
                </dt>
                <dd
                  class="min-w-0 break-words font-semibold leading-tight tabular-nums"
                  [class]="barraTableta() ? 'text-xs whitespace-nowrap' : compacto() ? 'text-sm' : 'text-lg'"
                  [class.text-destructive]="(seleccionado()?.flujoPropuesto ?? 0) < 0"
                >
                  {{ numeroObjetivo(seleccionado()?.flujoPropuesto) }}
                </dd>
              </div>
            </dl>
            @if (fuente.fuentesIncompletas()) {
              <p class="mb-2 text-xs font-medium text-muted-foreground" role="status">{{ t('partial') }}</p>
            }
            <hlm-tabs
              [tab]="vista()"
              (tabActivated)="cambiarVista($event)"
              [class.flex-1]="vistaAcotada()"
              [class.min-h-0]="vistaAcotada()"
            >
              <hlm-tabs-list
                class="w-full justify-start"
                data-slot="navegacion-principal-plan"
                finTiraDePestanas
                [tiraActiva]="barraTableta() || f.movil()"
                [soloScrollInterno]="barraTableta() || f.movil()"
                [class]="
                  f.movil()
                    ? 'h-12! min-w-0 max-w-full shrink-0 flex-nowrap items-center justify-start! gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar p-0.5 [&_button]:min-h-11 [&_button]:min-w-max [&_button]:flex-none! [&_button]:px-3 [&_button]:text-sm'
                    : barraTableta()
                      ? 'h-11! min-h-11 min-w-0 max-w-full shrink-0 flex-nowrap items-center justify-start! gap-1 overflow-x-auto overflow-y-hidden overscroll-x-contain no-scrollbar [&_button]:min-h-9 [&_button]:min-w-max [&_button]:pointer-coarse:min-w-11 [&_button]:flex-none! [&_button]:px-2! [&_button]:text-xs'
                      : compacto()
                        ? 'h-auto! flex-wrap gap-y-1'
                        : ''
                "
                [attr.aria-label]="t('title')"
              >
                <button hlmTabsTrigger="saldo">{{ t('projection') }}</button>
                <button hlmTabsTrigger="caja">{{ o('cash') }}</button>
                <button hlmTabsTrigger="detalle">{{ t('monthToMonth') }}</button>
                <button hlmTabsTrigger="desviaciones">{{ t('variances') }}</button>
                <button hlmTabsTrigger="reparto">{{ i18n.t('planning.hub.pool.title') }}</button>
                <button hlmTabsTrigger="seguimiento">{{ i18n.t('planning.health.title') }}</button>
                <button hlmTabsTrigger="graficas">{{ t('simulatorCharts') }}</button>
              </hlm-tabs-list>
              <div hlmTabsContent="saldo" class="min-w-0">
                @if (vista() === 'saldo') {
                  <ng-container [ngTemplateOutlet]="proyeccionPrincipal" />
                  @if (perfil() === 'deuda' && filaObjetivo()) {
                    <fin-seccion-del-plan
                      class="my-2 block"
                      data-slot="desglose-deuda-plegable"
                      [titulo]="t('breakdown', { month: mesCorto(mesElegidoParaObjetivo()) })"
                      [plegable]="true"
                      [spartan]="true"
                      [abierta]="true"
                    >
                      <ng-container [ngTemplateOutlet]="cifrasDelObjetivo" />
                    </fin-seccion-del-plan>
                  } @else {
                    <ng-container [ngTemplateOutlet]="resumenActivo" />
                  }
                }
              </div>
              <div hlmTabsContent="caja" class="min-w-0">
                @if (vista() === 'caja') {
                  <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 class="text-sm font-semibold">{{ o('cash') }}</h3>
                    @if (meses().length) {
                      <button hlmBtn type="button" variant="outline" size="sm" (click)="acercarAlMes(graficaCaja)">
                        {{ o('zoomMonth') }}
                      </button>
                    }
                  </div>
                  <p class="mb-2 text-xs text-muted-foreground">{{ o('cashExplained') }}</p>
                  @if (cajaLibreDelObjetivo(); as libre) {
                    <p class="mb-2 text-xs text-muted-foreground" data-slot="caja-libre-del-objetivo">
                      {{ o('cashVsFree', { total: f.money(libre.total), free: f.money(libre.libre) }) }}
                    </p>
                  }
                  <fin-chart
                    #graficaCaja
                    data-slot="liquidez-grafica"
                    [zoomTemporal]="true"
                    [fechaDestacada]="finDelMesElegido()"
                    (fechasVisibles)="actualizarRango($event)"
                    [option]="grafica()"
                    [height]="275"
                    [ariaLabel]="o('cash')"
                    (pick)="elegirMes($event)"
                  />
                  <ng-container
                    [ngTemplateOutlet]="controlesTemporales"
                    [ngTemplateOutletContext]="{ $implicit: graficaCaja }"
                  />
                  @if (seleccionado(); as mes) {
                    <div
                      class="mt-2 rounded-lg border border-border px-3 py-2"
                      data-slot="comparacion-del-mes"
                      aria-live="polite"
                    >
                      <p class="text-xs font-medium text-muted-foreground">{{ mesCorto(mes.id) }}</p>
                      <dl class="mt-1 grid grid-cols-3 gap-2 text-sm tabular-nums">
                        <div class="min-w-0">
                          <dt class="text-xs text-muted-foreground">{{ t('base') }}</dt>
                          <dd class="break-words font-semibold" data-slot="saldo-base-del-mes">
                            {{ f.money(mes.saldo) }}
                          </dd>
                        </div>
                        <div class="min-w-0">
                          <dt class="text-xs text-muted-foreground">{{ t('proposal') }}</dt>
                          <dd class="break-words font-semibold" data-slot="saldo-propuesto-del-mes">
                            {{ f.money(mes.saldoPropuesto) }}
                          </dd>
                        </div>
                        <div class="min-w-0">
                          <dt class="text-xs text-muted-foreground">{{ t('difference') }}</dt>
                          <dd
                            class="break-words font-semibold"
                            data-slot="diferencia-del-mes"
                            [class.text-destructive]="mes.saldoPropuesto < mes.saldo"
                          >
                            {{ f.money(mes.saldoPropuesto - mes.saldo) }}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  }
                }
              </div>
              <div
                hlmTabsContent="detalle"
                [class.flex]="vista() === 'detalle'"
                [class.flex-col]="vista() === 'detalle'"
                [class.flex-1]="vistaAcotada()"
                [class.min-h-0]="vistaAcotada()"
              >
                @if (vista() === 'detalle') {
                  <div class="my-2 flex flex-wrap items-center justify-between gap-2" data-slot="controles-mes-a-mes">
                    <p class="text-xs text-muted-foreground">{{ explicacionObjetivo() }}</p>
                    @if (filasObjetivo().length) {
                      <div class="ms-auto flex flex-wrap items-center justify-end gap-2">
                        <span class="text-xs text-muted-foreground">{{ i18n.t('table.rowsPerPage') }}</span>
                        <fin-select
                          class="w-20"
                          [compacto]="true"
                          [options]="tamanosDePagina"
                          [ariaLabel]="i18n.t('table.rowsPerPage.ariaLabel')"
                          [ngModel]="'' + mesesPorPagina()"
                          (ngModelChange)="cambiarTamanoDeTabla($event)"
                        />
                        @if (totalPaginasDeTabla() > 1) {
                          <nav
                            class="flex shrink-0 items-center gap-1.5"
                            [attr.aria-label]="t('monthToMonth')"
                            data-slot="paginacion-mes-a-mes"
                          >
                            <button
                              hlmBtn
                              type="button"
                              variant="outline"
                              size="sm"
                              [attr.aria-label]="i18n.t('table.page.previous')"
                              [disabled]="paginaActivaDeTabla() <= 0"
                              (click)="cambiarPaginaDeTabla(-1)"
                            >
                              <span aria-hidden="true">‹</span>
                            </button>
                            <span class="min-w-24 text-center text-xs font-medium tabular-nums" aria-live="polite">
                              {{
                                i18n.t('carousel.page', { n: paginaActivaDeTabla() + 1, total: totalPaginasDeTabla() })
                              }}
                            </span>
                            <button
                              hlmBtn
                              type="button"
                              variant="outline"
                              size="sm"
                              [attr.aria-label]="i18n.t('table.page.next')"
                              [disabled]="paginaActivaDeTabla() + 1 >= totalPaginasDeTabla()"
                              (click)="cambiarPaginaDeTabla(1)"
                            >
                              <span aria-hidden="true">›</span>
                            </button>
                          </nav>
                        }
                      </div>
                    }
                  </div>
                  <div
                    #scrollDeTabla
                    class="min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg border border-border"
                    [class.max-h-80]="f.movil()"
                    data-slot="scroll-mes-a-mes"
                    tabindex="0"
                    role="region"
                    [attr.aria-label]="t('monthToMonth')"
                  >
                    <table class="w-full border-collapse text-sm" data-slot="mes-a-mes-del-objetivo">
                      <thead class="sticky top-0 z-10 bg-card text-xs text-muted-foreground">
                        <tr>
                          <th scope="col" class="p-2 text-start">{{ t('month') }}</th>
                          @for (clave of columnasObjetivo(); track clave) {
                            <th scope="col" class="p-2 text-end">{{ o(clave) }}</th>
                          }
                        </tr>
                      </thead>
                      <tbody>
                        @for (fila of filasDePagina(); track fila.id) {
                          <tr
                            class="border-t border-border tabular-nums"
                            [class.bg-muted]="mesElegidoParaObjetivo() === fila.id"
                          >
                            <th scope="row" class="p-1 text-start">
                              <button
                                hlmBtn
                                variant="ghost"
                                size="sm"
                                (click)="elegirMes(fila.id)"
                                [attr.aria-pressed]="mesElegidoParaObjetivo() === fila.id"
                              >
                                {{ mesCorto(fila.id) }}
                              </button>
                            </th>
                            @for (clave of columnasObjetivo(); track clave) {
                              <td class="p-2 text-end whitespace-nowrap">{{ numeroObjetivo(fila.valores[clave]) }}</td>
                            }
                          </tr>
                        } @empty {
                          <tr>
                            <td
                              class="p-4 text-sm text-muted-foreground"
                              [attr.colspan]="columnasObjetivo().length + 1"
                            >
                              {{ o('noGoal') }}
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
              <div
                hlmTabsContent="desviaciones"
                class="min-w-0"
                [class.flex-1]="vista() === 'desviaciones'"
                [class.min-h-0]="vista() === 'desviaciones'"
              >
                @if (vista() === 'desviaciones') {
                  <div
                    class="@container grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2"
                    [class.overflow-y-auto]="horizontalTableta()"
                    [attr.tabindex]="horizontalTableta() ? 0 : null"
                    [attr.role]="horizontalTableta() ? 'region' : null"
                    [attr.aria-label]="horizontalTableta() ? t('variances') : null"
                    [class]="barraTableta() || f.movil() ? 'grid-rows-[auto_auto]! content-start h-auto!' : ''"
                    data-slot="desviaciones-ajustadas"
                  >
                    <p class="text-xs text-muted-foreground">{{ t('variancesHint') }}</p>
                    <div
                      class="grid min-h-0 min-w-0 auto-rows-fr gap-3"
                      [class]="
                        barraTableta()
                          ? 'auto-rows-max! content-start'
                          : filasObjetivo().length && filasDePresupuesto().length
                            ? '@min-[720px]:grid-cols-2'
                            : ''
                      "
                    >
                      @if (filasObjetivo().length) {
                        <section
                          class="flex min-h-0 min-w-0 flex-col rounded-lg border border-border p-2"
                          [class]="barraTableta() || f.movil() ? 'min-h-fit!' : ''"
                        >
                          <h3 class="text-sm font-semibold">{{ o('goalGap') }}</h3>
                          <fin-chart
                            [class]="barraTableta() || f.movil() ? 'min-h-fit! flex-none!' : 'min-h-0!'"
                            data-slot="desviacion-del-objetivo"
                            [option]="graficaBrecha()"
                            [height]="barraTableta() || f.movil() ? altoDeLienzoDeDesviacionTableta : 'fill'"
                            [ariaLabel]="o('goalGap')"
                            [zoomTemporal]="true"
                            [fechaDestacada]="finDelMesElegido()"
                            [zoomObjetivo]="contextoDelMesActivo()"
                            (pick)="elegirMes($event)"
                          />
                        </section>
                      }
                      @if (filasDePresupuesto().length) {
                        <section
                          class="flex min-h-0 min-w-0 flex-col rounded-lg border border-border p-2"
                          [class]="barraTableta() || f.movil() ? 'min-h-fit!' : ''"
                        >
                          <h3 class="text-sm font-semibold">{{ t('budget') }}</h3>
                          <fin-chart
                            [class]="barraTableta() || f.movil() ? 'min-h-fit! flex-none!' : 'min-h-0!'"
                            data-slot="desviaciones-presupuesto"
                            [option]="graficaDeDesviaciones()"
                            [height]="barraTableta() || f.movil() ? altoDeLienzoDeDesviacionTableta : 'fill'"
                            [ariaLabel]="t('variances')"
                          />
                        </section>
                      } @else {
                        <p class="self-center text-sm text-muted-foreground">{{ t('noBudgets') }}</p>
                      }
                    </div>
                  </div>
                }
              </div>
              <div hlmTabsContent="reparto" class="min-w-0">
                @if (vista() === 'reparto') {
                  <ng-container [ngTemplateOutlet]="resumenActivo" />
                }
                <fin-reparto-del-plan
                  [soloMetas]="perfil() !== 'deuda'"
                  [horizontalTableta]="horizontalTableta()"
                  [meses]="meses()"
                  [disponible]="fuente.disponible()"
                  [deudas]="fuente.deudasParaComparar()"
                  [tarjetas]="fuente.extractosParaComparar()"
                  [bimoneda]="fuente.extractosBimoneda()"
                  [mesId]="seleccionado()?.id ?? ''"
                />
              </div>
              <div hlmTabsContent="seguimiento" class="min-w-0">
                @if (vista() === 'seguimiento') {
                  <ng-content select="[data-ejecucion-plan]" />
                  <ng-container [ngTemplateOutlet]="resumenActivo" />
                }
                <fin-seguimiento-del-plan
                  [activo]="vista() === 'seguimiento'"
                  [meses]="meses()"
                  [disponible]="fuente.disponible()"
                  [mesId]="seleccionado()?.id ?? ''"
                  [semanaInicial]="retorno()?.semana ?? ''"
                  (salidaAlCalendario)="salidaAlCalendario.emit($event)"
                />
              </div>
              <div hlmTabsContent="graficas" class="min-w-0">
                @if (vista() === 'graficas') {
                  <fin-explorador-del-plan
                    [graficasDelObjetivo]="escenariosDelObjetivo()"
                    [mesId]="mesElegidoParaObjetivo()"
                    (eligeMes)="elegirMes($event)"
                  />
                  <fin-seccion-del-plan
                    class="block"
                    [class]="barraTableta() ? 'mt-4' : 'mt-3'"
                    [titulo]="o('categories')"
                    [plegable]="true"
                    [spartan]="true"
                  >
                    <fin-categorias-del-plan
                      [integradaEnTableta]="barraTableta()"
                      [meses]="meses()"
                      [mesId]="mesElegidoParaObjetivo()"
                    />
                  </fin-seccion-del-plan>
                }
              </div>
            </hlm-tabs>
          }
        </div>
        <aside
          class="min-h-0 min-w-0 rounded-xl border border-border bg-card px-3 py-3"
          [class.overflow-y-auto]="!f.movil()"
          data-slot="decision-del-mes"
          [class.invisible]="fuente.cargando()"
          [class.px-2]="barraTableta() && f.orientacion() === 'horizontal' && perfil() === 'inversion'"
        >
          <div class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 class="text-sm font-bold">{{ t('breakdown', { month: mesCorto(mesElegidoParaObjetivo()) }) }}</h2>
            @if (opcionesDeAnio().length) {
              <div
                class="inline-flex min-w-0 items-center gap-2"
                [class]="f.movil() ? 'w-full flex-wrap' : 'ms-auto shrink-0'"
                data-slot="filtro-fechas-plan"
              >
                <fin-select
                  class="w-24"
                  [compacto]="true"
                  [options]="opcionesDeAnio()"
                  [ariaLabel]="o('year')"
                  [ngModel]="anioElegido()"
                  (ngModelChange)="elegirAnio($event)"
                />
                <fin-select
                  class="w-36"
                  [compacto]="true"
                  [options]="mesesDelAnio()"
                  [ariaLabel]="t('month')"
                  [ngModel]="mesElegidoParaObjetivo()"
                  (ngModelChange)="elegirMes($event)"
                />
              </div>
            }
          </div>
          @if ((vista() === 'caja' || vista() === 'seguimiento' || vista() === 'reparto') && seleccionado(); as m) {
            <dl class="mb-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
              <div>
                <dt class="text-muted-foreground">{{ t('base') }}</dt>
                <dd class="font-semibold">{{ f.money(m.saldo) }}</dd>
              </div>
              <div>
                <dt class="text-muted-foreground">{{ t('proposal') }}</dt>
                <dd class="font-semibold">{{ f.money(m.saldoPropuesto) }}</dd>
              </div>
              <div>
                <dt class="text-muted-foreground">{{ t('difference') }}</dt>
                <dd class="font-semibold">{{ f.money(m.saldoPropuesto - m.saldo) }}</dd>
              </div>
              <div>
                <dt class="text-muted-foreground">{{ t('monthMargin') }}</dt>
                <dd class="font-semibold">{{ f.money(m.flujoPropuesto) }}</dd>
              </div>
            </dl>
          }
          @if (vista() !== 'caja' && !fuente.cargando()) {
            @if (perfil() === 'deuda' && filaObjetivo()) {
              <div class="mb-3" data-slot="desglose-deuda-lateral">
                <fin-seccion-del-plan [titulo]="tituloObjetivo()" [plegable]="true" [spartan]="true" [abierta]="true">
                  <ng-container [ngTemplateOutlet]="cifrasDelObjetivo" />
                </fin-seccion-del-plan>
              </div>
            } @else {
              <ng-container [ngTemplateOutlet]="resumenActivo" />
            }
          }
          <ng-content />
          @if (!fuente.cargando()) {
            @if (seleccionado(); as mes) {
              @if (vista() === 'caja' || vista() === 'detalle') {
                <div class="mt-3">
                  <fin-seccion-del-plan
                    [titulo]="t('breakdown', { month: mesCorto(mes.id) })"
                    [plegable]="true"
                    [spartan]="true"
                    [abierta]="true"
                  >
                    <ul class="max-h-52 divide-y divide-border overflow-y-auto text-sm">
                      @for (partida of partidasSeleccionadas(); track partida.id) {
                        <li class="flex items-center justify-between gap-3 py-2">
                          <span class="min-w-0 break-words"
                            >{{ partida.nombre }}
                            <span class="block text-xs text-muted-foreground">{{ t('source.' + partida.origen) }}</span>
                          </span>
                          <div class="grid shrink-0 justify-items-end gap-1 text-end tabular-nums">
                            <span [class.text-destructive]="partida.monto < 0">{{ f.money(partida.monto) }}</span>
                            @if (partida.origen === 'cobro') {
                              <button
                                hlmBtn
                                type="button"
                                size="sm"
                                variant="outline"
                                (click)="fuente.alternarCobro(partida.id)"
                                [attr.aria-pressed]="fuente.cobrosAplazados().has(partida.id)"
                              >
                                {{ t(fuente.cobrosAplazados().has(partida.id) ? 'undoDelay' : 'delay') }}
                              </button>
                            }
                          </div>
                        </li>
                      } @empty {
                        <li class="py-2 text-muted-foreground">{{ t('empty') }}</li>
                      }
                    </ul>
                  </fin-seccion-del-plan>
                </div>
              }
            }
            @if (vista() === 'detalle') {
              <fin-seccion-del-plan [titulo]="t('nativeStatements')" [plegable]="true" [spartan]="true">
                <p class="text-xs text-muted-foreground">{{ t('nativeStatementsHint') }}</p>
                <ul class="divide-y divide-border" data-slot="extractos-nativos">
                  @for (fila of extractosDelMes(); track fila.id) {
                    <li class="flex items-start justify-between gap-3 py-2 text-sm">
                      <span class="min-w-0 break-words">{{ fila.tarjeta }}</span>
                      <strong class="shrink-0 tabular-nums">{{ formatearExtracto(fila.monto, fila.moneda) }}</strong>
                    </li>
                  } @empty {
                    <li class="py-2 text-sm text-muted-foreground">{{ t('empty') }}</li>
                  }
                </ul>
              </fin-seccion-del-plan>
            }

            <p class="mt-3 text-xs text-muted-foreground">
              {{ t('wealth', { amount: f.money(fuente.patrimonio()) }) }}
            </p>
            @if (fuente.hayOtrasMonedas()) {
              <p class="mt-1 text-xs text-muted-foreground">{{ t('onlyBase') }}</p>
            }
            @if (fuente.cobrosSinFecha().length) {
              <p class="mt-1 text-xs text-muted-foreground">
                {{ t('noDate', { count: fuente.cobrosSinFecha().length }) }}
              </p>
            }
          }
        </aside>
      </div>
    }
    <ng-template #proyeccionPrincipal>
      <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">{{ tituloObjetivo() }}</h3>
        @if (filasObjetivo().length) {
          <div class="flex min-w-0 flex-wrap items-center gap-2">
            @if (!soloGrafica()) {
              <button
                hlmBtn
                type="button"
                variant="outline"
                size="sm"
                [class.min-h-11]="barraTableta()"
                data-slot="datos-de-la-proyeccion"
                (click)="abrirDatosDeProyeccion()"
              >
                {{ t('openMonthlyData') }}
              </button>
            }
            <button hlmBtn type="button" variant="outline" size="sm" (click)="acercarAlMes(graficaPrincipal())">
              {{ o('zoomMonth') }}
            </button>
          </div>
        }
      </div>
      <p class="mb-2 text-xs text-muted-foreground">{{ explicacionObjetivo() }}</p>
      @if (filasObjetivo().length) {
        <fin-chart
          #graficaPrincipalRef
          data-slot="grafica-objetivo-plan"
          [option]="graficaObjetivo()"
          [height]="285"
          [zoomTemporal]="true"
          [fechaDestacada]="finDelMesElegido()"
          (fechasVisibles)="actualizarRango($event)"
          [ariaLabel]="tituloObjetivo()"
          (pick)="elegirMes($event)"
        />
        <ng-container
          [ngTemplateOutlet]="controlesTemporales"
          [ngTemplateOutletContext]="{ $implicit: graficaPrincipalRef }"
        />
      } @else {
        <p class="my-5 text-sm text-muted-foreground">{{ o('noGoal') }}</p>
      }
    </ng-template>
    <ng-template #controlesTemporales let-grafica>
      <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p class="text-xs text-muted-foreground" [class]="barraTableta() ? 'min-w-0 flex-1' : ''">
          {{ o('zoomHint') }}
        </p>
        <div
          class="flex items-center gap-1"
          [class]="barraTableta() ? 'ms-auto shrink-0 justify-end' : 'flex-wrap'"
          data-slot="controles-zoom-plan"
        >
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="sm"
            [attr.aria-label]="o('zoomIn')"
            (click)="grafica.ajustarZoomTemporal('acercar')"
          >
            +
          </button>
          <button
            hlmBtn
            type="button"
            variant="outline"
            size="sm"
            [attr.aria-label]="o('zoomOut')"
            (click)="grafica.ajustarZoomTemporal('alejar')"
          >
            −
          </button>
          <button
            hlmBtn
            type="button"
            variant="ghost"
            size="sm"
            data-slot="restablecer-zoom-plan"
            [class.min-h-11]="barraTableta()"
            (click)="grafica.ajustarZoomTemporal('restaurar')"
          >
            {{ o('zoomReset') }}
          </button>
        </div>
      </div>
      @if (rangoVisible(); as rango) {
        <p class="mt-1 text-xs tabular-nums text-muted-foreground" data-slot="rango-temporal">
          {{ fechaDelDetalle(rango.desde) }} · {{ fechaDelDetalle(rango.hasta) }}
        </p>
      }
      @if (rangoDetallado()) {
        <section class="mt-2 rounded-lg border border-border px-3 py-2" data-slot="detalle-temporal">
          <h4 class="text-xs font-semibold">{{ o('dated') }}</h4>

          @if (partidasConFecha().length) {
            <ul class="mt-2 max-h-36 space-y-1 overflow-auto text-xs">
              @for (partida of partidasConFecha(); track $index) {
                <li class="flex flex-wrap justify-between gap-x-3 border-t border-border py-1">
                  <span>{{ partida.nombre }} · {{ fechaDelDetalle(fechaIso(partida.fecha)) }}</span>
                  <span class="tabular-nums">{{ numeroObjetivo(partida.monto) }}</span>
                </li>
              }
            </ul>
          } @else {
            <p class="mt-1 text-xs text-muted-foreground">{{ o('noDated') }}</p>
          }
        </section>
      }
    </ng-template>
    <ng-template #resumenActivo>
      <section class="my-2 rounded-lg border border-border p-2 text-sm" data-slot="resumen-del-objetivo">
        <h3 class="text-xs font-semibold text-muted-foreground">
          {{ tituloObjetivo() }} · {{ mesCorto(mesElegidoParaObjetivo()) }}
        </h3>
        <ng-container [ngTemplateOutlet]="cifrasDelObjetivo" />
      </section>
    </ng-template>
    <ng-template #cifrasDelObjetivo>
      @if (perfil() === 'deuda' && reservaDeMetasDelMes(); as reserva) {
        <p class="mt-1 text-xs">
          {{ o('reservedForGoals', { amount: f.money(reserva.reservado), free: f.money(reserva.cajaLibre) }) }}
        </p>
      }
      @if (filaObjetivo(); as fila) {
        <dl
          class="mt-1 grid grid-cols-2 gap-2 tabular-nums"
          [class]="barraTableta() && perfil() === 'deuda' ? 'grid-cols-1! gap-0! divide-y divide-border' : ''"
        >
          @for (clave of columnasObjetivo(); track clave) {
            <div
              class="min-w-0"
              [class]="barraTableta() && perfil() === 'deuda' ? 'flex items-center justify-between gap-2 py-1' : ''"
            >
              <dt class="text-xs text-muted-foreground">{{ o(clave) }}</dt>
              <dd
                class="font-semibold"
                [class]="
                  barraTableta() && perfil() === 'deuda' ? 'shrink-0 whitespace-nowrap text-end text-sm' : 'break-words'
                "
              >
                {{ numeroObjetivo(fila.valores[clave]) }}
              </dd>
            </div>
          }
        </dl>
      } @else {
        <p class="mt-1 text-xs text-muted-foreground">{{ o('noGoal') }}</p>
      }
      @if (mensajeObjetivo(); as mensaje) {
        <p class="mt-2 text-xs font-medium text-muted-foreground">{{ mensaje }}</p>
      }
    </ng-template>
  `,
})
export class CentroDePlanificacionComponent {
  protected readonly f = inject(PlanningFachada);
  protected readonly fuente = this.f.liquidez;
  protected readonly i18n = inject(I18nService);
  private readonly tema = inject(ChartThemeService);
  private readonly injector = inject(Injector);
  protected readonly meses = this.fuente.mesesProyectados;
  readonly soloGrafica = input(false);
  readonly compacto = input(false);
  readonly barraTableta = input(false);
  readonly horizontalTableta = input(false);
  protected readonly altoDeLienzoDeDesviacionTableta = 260;
  readonly abrirEnSeguimiento = input(false);
  protected readonly graficaPrincipal = viewChild<ChartComponent>('graficaPrincipalRef');
  protected acercarAlMes(grafica?: ChartComponent): void {
    const id = this.mesElegidoParaObjetivo();
    if (id && grafica) {
      const rango = contextoDelMes(id);
      grafica.enfocarFechas(rango.desde, rango.hasta);
    }
  }
  readonly retorno = input<{ mes: string; semana: string }>();
  readonly salidaAlCalendario = output<{ mes: string; semana: string }>();
  protected readonly vista = linkedSignal<string>(() => {
    this.f.planningTab();
    return this.retorno() || this.abrirEnSeguimiento() ? 'seguimiento' : 'saldo';
  });
  protected readonly vistaAcotada = computed(
    () => !this.f.movil() && (this.vista() === 'detalle' || this.vista() === 'desviaciones'),
  );
  protected readonly ajustado = computed(() => mesMasAjustado(this.meses()));
  private readonly mes = linkedSignal({
    source: () => ({ retorno: this.retorno()?.mes, actual: this.meses()[0]?.id ?? '' }),
    computation: (fuente, anterior) => fuente.retorno ?? anterior?.value ?? fuente.actual,
  });
  protected readonly opcionesDeMes = computed(() => {
    const filas =
      this.vista() === 'saldo' ||
      this.vista() === 'detalle' ||
      this.vista() === 'desviaciones' ||
      this.vista() === 'graficas'
        ? this.filasObjetivo()
        : [];
    return (filas.length ? filas : this.meses()).map((m) => ({ value: m.id, label: this.mesCorto(m.id) }));
  });
  protected readonly mesElegidoParaObjetivo = computed(
    () => this.opcionesDeMes().find((m) => m.value === this.mes())?.value ?? this.opcionesDeMes()[0]?.value ?? '',
  );
  protected readonly cajaLibreDelObjetivo = computed(() => {
    const id = this.mesElegidoParaObjetivo();
    const ahorro = this.fuente.objetivoDeAhorro()?.puntos.find((p) => p.id === id);
    if (ahorro) return { total: ahorro.caja, libre: ahorro.cajaLibre };
    const reservas = this.fuente.reservasDelPlanDeDeuda().find((p) => p.id === id);
    return reservas ? { total: reservas.caja, libre: reservas.cajaLibre } : null;
  });
  protected readonly seleccionado = computed(() => this.meses().find((m) => m.id === this.mes()));
  protected readonly partidasSeleccionadas = computed(() => {
    const m = this.seleccionado();
    return m ? [...m.partidas, ...m.cambios] : [];
  });
  protected readonly extractosDelMes = computed(() => {
    const mes = this.seleccionado()?.id;
    if (!mes) return [];
    const meses = this.meses().map((m) => m.id);
    return this.fuente.extractosNativos().flatMap((fila) => {
      const inicio = meses.indexOf(fila.primerMes);
      const monto = inicio < 0 ? 0 : (fila.cuota[meses.indexOf(mes) - inicio] ?? 0);
      return monto > 0 ? [{ ...fila, monto }] : [];
    });
  });
  protected formatearExtracto(monto: number, moneda: string): string {
    return new Intl.NumberFormat(this.f.locale(), {
      style: 'currency',
      currency: moneda,
      currencyDisplay: 'symbol',
    }).format(monto);
  }

  protected readonly estadoDelMes = computed(() => {
    const flujo = this.seleccionado()?.flujoPropuesto;
    if (flujo === undefined) return this.o('horizon');
    return this.t(flujo < -0.005 ? 'deficit' : flujo > 0.005 ? 'surplus' : 'balanced');
  });

  protected readonly rangoVisible = signal<RangoTemporal | null>(null);
  protected readonly rangoDetallado = computed(() => {
    const rango = this.rangoVisible();
    return rango && rango.hasta - rango.desde <= 31 * DIA ? rango : null;
  });
  protected readonly partidasConFecha = computed(() => {
    const rango = this.rangoDetallado();
    return rango
      ? fechasEnRango(
          this.meses().flatMap((m) => m.partidas),
          rango,
        )
      : [];
  });
  protected fechaIso(fecha: string): number {
    return Date.parse(fecha + 'T00:00:00Z');
  }
  readonly seguimientoVisible = computed(() => this.vista() === 'seguimiento');
  abrirSeguimiento(): void {
    this.cambiarVista('seguimiento');
  }
  protected abrirDatosDeProyeccion(): void {
    this.cambiarVista('detalle');
    afterNextRender(() => this.scrollDeTabla()?.nativeElement.focus(), { injector: this.injector });
  }

  protected cambiarVista(vista: string): void {
    this.rangoVisible.set(null);
    this.vista.set(vista);
  }
  protected actualizarRango(rango: RangoTemporal): void {
    this.rangoVisible.set(rango);
  }
  protected fechaDelDetalle(timestamp: number): string {
    return new Intl.DateTimeFormat(this.f.locale(), { dateStyle: 'medium', timeZone: 'UTC' }).format(timestamp);
  }
  protected readonly grafica = computed<ChartOption>(() => {
    const meses = this.meses();
    const tema = this.tema.palette();
    const seleccionado = this.mesElegidoParaObjetivo();
    const etiqueta = { color: tema.muted };
    return {
      animation: false,
      color: [tema.muted, tema.accent],
      ...escalaTemporalDelPlan(
        meses.map((m) => m.id),
        this.f.locale(),
        tema.muted,
        tema.surface,
      ),
      grid: { top: 38, right: 16, left: 16, bottom: 36, containLabel: true },
      tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => this.formatearImporteTemporal(valor) },
      legend: { top: 1, left: 'center', textStyle: { color: tema.text } },
      yAxis: {
        type: 'value',
        axisLabel: { ...etiqueta, formatter: (valor: number) => this.f.compactMoney(valor) },
        splitLine: { lineStyle: { color: tema.line } },
      },
      series: [
        {
          name: this.t('base'),
          type: 'line',
          symbol: 'circle',
          lineStyle: { type: 'dashed', width: 2 },
          ...franjaDelMes(seleccionado, tema.accent),
          data: meses.map((m) => ({
            id: m.id,
            value: [cierreDelMes(m.id), m.saldo],
            symbolSize: m.id === seleccionado ? 12 : 5,
          })),
        },
        {
          name: this.t('proposal'),
          type: 'line',
          symbol: 'circle',
          lineStyle: { width: 3 },
          symbolSize: 8,
          data: meses.map((m) => ({
            id: m.id,
            value: [cierreDelMes(m.id), m.saldoPropuesto],
            symbolSize: m.id === seleccionado ? 15 : 8,
            itemStyle: { color: m.saldoPropuesto < 0 ? tema.danger : tema.accent },
          })),
          markLine: {
            silent: true,
            symbol: 'none',
            data: [{ yAxis: 0 }],
            label: { show: false },
            lineStyle: { color: tema.danger, type: 'dashed' },
          },
        },
      ],
    };
  });

  protected readonly filasDePresupuesto = computed(() =>
    this.f.presupuestos
      .filas()
      .filter((f) => f.limite !== null)
      .slice(0, 8),
  );
  protected readonly graficaDeDesviaciones = computed<ChartOption>(() => {
    const filas = this.filasDePresupuesto();
    const tema = this.tema.palette();
    return {
      animation: false,
      color: [tema.muted, tema.accent],
      grid: { top: 38, right: 12, left: 12, bottom: 8, containLabel: true },
      legend: { top: 1, textStyle: { color: tema.text } },
      tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => this.f.money(Number(valor)) },
      xAxis: {
        type: 'value',
        axisLabel: { color: tema.muted, formatter: (valor: number) => this.f.compactMoney(valor) },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: filas.map((f) => f.categoria.name),
        axisLabel: { color: tema.muted, width: 120, overflow: 'truncate' },
      },
      series: [
        { name: this.t('budget'), type: 'bar', data: filas.map((f) => f.limite ?? 0) },
        {
          name: this.t('actual'),
          type: 'bar',
          data: filas.map((f) => ({
            value: f.gastado,
            itemStyle: { color: f.gastado > (f.limite ?? 0) ? tema.danger : tema.accent },
          })),
        },
      ],
    };
  });

  protected readonly opcionesDeAnio = computed(() =>
    [...new Set(this.opcionesDeMes().map((m) => m.value.slice(0, 4)))].map((value) => ({ value, label: value })),
  );
  protected readonly contextoDelMesActivo = computed(() =>
    this.mesElegidoParaObjetivo() ? contextoDelMes(this.mesElegidoParaObjetivo()) : null,
  );
  protected readonly finDelMesElegido = computed(() =>
    this.mesElegidoParaObjetivo() ? cierreDelMes(this.mesElegidoParaObjetivo()) : null,
  );
  protected readonly anioElegido = computed(() => this.mesElegidoParaObjetivo().slice(0, 4));
  protected readonly mesesDelAnio = computed(() => {
    const formato = new Intl.DateTimeFormat(this.f.locale(), { month: 'long', timeZone: 'UTC' });
    return this.opcionesDeMes()
      .filter((m) => m.value.startsWith(this.anioElegido() + '-'))
      .map((m) => ({ ...m, label: formato.format(inicioDelMes(m.value)) }));
  });
  protected elegirAnio(anio: string): void {
    const opciones = this.opcionesDeMes().filter((m) => m.value.startsWith(anio + '-'));
    const mismoMes = anio + this.mesElegidoParaObjetivo().slice(4);
    const elegido = opciones.find((m) => m.value === mismoMes) ?? opciones[0];
    if (elegido) this.elegirMes(elegido.value);
  }
  protected readonly tamanosDePagina = [6, 12, 24, 48].map((n) => ({ value: String(n), label: String(n) }));
  protected readonly mesesPorPagina = signal(12);
  private readonly scrollDeTabla = viewChild<ElementRef<HTMLElement>>('scrollDeTabla');
  private readonly paginaDeTabla = linkedSignal({
    source: this.mesElegidoParaObjetivo,
    computation: (mes) => this.paginaDelMes(mes),
  });
  protected readonly totalPaginasDeTabla = computed(() =>
    Math.max(1, Math.ceil(this.filasObjetivo().length / this.mesesPorPagina())),
  );
  protected readonly paginaActivaDeTabla = computed(() =>
    Math.min(this.paginaDeTabla(), this.totalPaginasDeTabla() - 1),
  );
  protected readonly filasDePagina = computed(() => {
    const desde = this.paginaActivaDeTabla() * this.mesesPorPagina();
    return this.filasObjetivo().slice(desde, desde + this.mesesPorPagina());
  });
  private paginaDelMes(mes: string): number {
    return Math.floor(
      Math.max(
        0,
        this.filasObjetivo().findIndex((f) => f.id === mes),
      ) / this.mesesPorPagina(),
    );
  }
  protected cambiarPaginaDeTabla(delta: number): void {
    this.paginaDeTabla.set(Math.max(0, Math.min(this.totalPaginasDeTabla() - 1, this.paginaActivaDeTabla() + delta)));
    this.reiniciarScrollDeTabla();
  }
  protected cambiarTamanoDeTabla(valor: string): void {
    if (!this.tamanosDePagina.some((o) => o.value === valor)) return;
    const seleccionado = this.filasDePagina().find((f) => f.id === this.mesElegidoParaObjetivo());
    const ancla = seleccionado?.id ?? this.filasDePagina()[0]?.id ?? '';
    this.mesesPorPagina.set(Number(valor));
    this.paginaDeTabla.set(this.paginaDelMes(ancla));
    this.reiniciarScrollDeTabla();
  }
  private reiniciarScrollDeTabla(): void {
    this.scrollDeTabla()?.nativeElement.scrollTo({ top: 0 });
  }
  protected elegirMes(id: string): void {
    if (this.opcionesDeMes().some((m) => m.value === id)) {
      this.mes.set(id);
      if (this.vista() === 'detalle') this.paginaDeTabla.set(this.paginaDelMes(id));
    }
  }

  private readonly clave = computed(() => claveDeObjetivo(this.f.sufijo(this.f.planningTab()), this.f.compraCuotas()));
  private readonly perfil = computed(() => perfilDeObjetivo(this.clave()));
  private readonly textos: TextosDelObjetivo = {
    texto: (clave, parametros) => this.o(clave, parametros),
    mes: (id) => this.mesCorto(id),
    dinero: (monto) => this.f.money(monto),
  };
  private readonly datosDelObjetivo = computed<DatosDelObjetivo>(() => {
    const perfil = this.perfil();
    switch (perfil) {
      case 'deuda':
        return { perfil, pagos: this.f.hayDeudas() ? this.fuente.pagosDelObjetivo() : null };
      case 'inversion':
        return { perfil, cdt: this.fuente.objetivoDeCdt() };
      case 'compra':
        return {
          perfil,
          meses: this.meses(),
          serie: this.f.escenario().deudas.find((d) => d.id === 'compra:simulada') ?? null,
        };
      case 'ahorro':
        return { perfil, ahorro: this.fuente.objetivoDeAhorro() };
    }
  });
  protected readonly tituloObjetivo = computed(() => this.o(this.clave()));
  protected readonly explicacionObjetivo = computed(() => this.o(this.clave() + 'Hint'));
  protected readonly columnasObjetivo = computed(() => columnasDelObjetivo(this.perfil()));
  protected readonly filasObjetivo = computed(() => filasDelObjetivo(this.datosDelObjetivo()));
  protected readonly reservaDeMetasDelMes = computed(() =>
    this.fuente.reservasDelPlanDeDeuda().find((m) => m.id === this.mesElegidoParaObjetivo()),
  );
  protected readonly filaObjetivo = computed(() =>
    this.filasObjetivo().find((f) => f.id === this.mesElegidoParaObjetivo()),
  );
  readonly metricasVerificadas = computed<readonly Metrica[]>(() => {
    const fila = this.filaObjetivo();
    if (!fila) return [];
    return clavesDeMetricas(this.perfil()).map((clave) => ({
      label: this.o(clave),
      value: this.numeroObjetivo(fila.valores[clave]),
      hint: this.mesCorto(fila.id),
    }));
  });

  readonly instantaneaDeDeuda = computed(() => {
    if (this.perfil() !== 'deuda' || !this.filasObjetivo().length) return null;
    const meses = this.fuente.pagosDelObjetivo().meses;
    return {
      mesesDeProyeccion: meses.map((m) => m.id),
      saldoTotal: meses.map((m) => m.propuesta.saldo),
      ahorroAcumulado: [],
      flujoLibre: [],
    };
  });
  protected readonly mensajeObjetivo = computed(() =>
    mensajeDelObjetivo(this.datosDelObjetivo(), this.mesElegidoParaObjetivo(), this.textos),
  );

  protected readonly graficaObjetivo = computed(() =>
    this.trazarObjetivo(lineasPrincipales(this.perfil(), this.textos)),
  );
  protected readonly graficaBrecha = computed(() =>
    this.trazarObjetivo([{ nombre: this.o('goalGap'), dato: (f) => f.brecha }]),
  );
  protected readonly escenariosDelObjetivo = computed(() => {
    const guardados =
      this.perfil() === 'deuda' ? this.f.escenariosGuardados().filter((g) => g.mesesDeProyeccion?.length) : [];
    const comparacion = guardados.length
      ? [
          {
            id: 'otros-escenarios-de-deuda',
            etiqueta: this.i18n.t('planning.sim.chart.compare'),
            grafica: this.trazarObjetivo([
              ...lineasPrincipales('deuda', this.textos),
              ...guardados.map((guardado): LineaDeObjetivo => ({
                nombre: guardado.nombre,
                dato: (fila) => guardado.saldoTotal[guardado.mesesDeProyeccion?.indexOf(fila.id) ?? -1] ?? null,
              })),
            ]),
          },
        ]
      : [];
    const curvas = curvasDelObjetivo(this.perfil(), this.textos).map(({ id, etiqueta, lineas }) => ({
      id,
      etiqueta,
      grafica: this.trazarObjetivo(lineas),
    }));
    return [
      { id: 'contexto-objetivo', etiqueta: this.tituloObjetivo(), grafica: this.graficaObjetivo() },
      ...curvas,
      ...comparacion,
      { id: 'contexto-brecha', etiqueta: this.o('goalGap'), grafica: this.graficaBrecha() },
      { id: 'contexto-caja', etiqueta: this.o('cash'), grafica: this.grafica() },
    ];
  });
  private trazarObjetivo(lineas: readonly LineaDeObjetivo[]): ChartOption {
    return graficaDelObjetivo(this.filasObjetivo(), lineas, {
      locale: this.f.locale(),
      mesElegido: this.mesElegidoParaObjetivo(),
      tema: this.tema.palette(),
      compacto: (monto) => this.f.compactMoney(monto),
      importe: (valor) => this.formatearImporteTemporal(valor),
    });
  }
  private formatearImporteTemporal(valor: unknown): string {
    const monto = Array.isArray(valor) ? valor[1] : valor;
    return typeof monto === 'number' && Number.isFinite(monto) ? this.f.money(monto) : '—';
  }
  protected numeroObjetivo(monto?: number): string {
    return monto === undefined ? '—' : this.f.money(monto);
  }
  protected o(clave: string, parametros?: Record<string, string | number>): string {
    return this.i18n.t('planning.goal.' + clave, parametros);
  }

  protected mesCorto(id: string): string {
    return id
      ? new Intl.DateTimeFormat(this.f.locale(), {
          month: 'short',
          year: '2-digit',
          timeZone: 'UTC',
        }).format(new Date(id + '-01T00:00:00Z'))
      : '';
  }

  protected t(clave: string, params?: Record<string, string | number>): string {
    return this.i18n.t('planning.hub.' + clave, params);
  }
}
