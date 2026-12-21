import { Component, ElementRef, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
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
  mesesConDeuda,
  type RangoTemporal,
} from '../dominio/escala-temporal-del-plan';
import { mesMasAjustado } from '../dominio/liquidez-del-plan';
import { CategoriasDelPlanComponent } from './categorias-del-plan';
import { ExploradorDelPlanComponent } from './explorador-del-plan';
import { RepartoDelPlanComponent } from './reparto-del-plan';
import { SeguimientoDelPlanComponent } from './seguimiento-del-plan';
import { SeccionDelPlanComponent } from './seccion-del-plan/seccion-del-plan';

interface FilaDeObjetivo {
  id: string;
  base: number;
  propuesta: number;
  brecha: number;
  valores: Record<string, number>;
}

@Component({
  selector: 'fin-centro-de-planificacion',
  imports: [
    NgTemplateOutlet,
    FormsModule,
    UiSelectComponent,
    HlmButton,
    HlmTabsImports,
    ChartComponent,
    ExploradorDelPlanComponent,
    RepartoDelPlanComponent,
    SeguimientoDelPlanComponent,
    SeccionDelPlanComponent,
    CategoriasDelPlanComponent,
  ],
  host: { class: 'block min-w-0 min-h-0 h-full', 'data-slot': 'centro-de-planificacion' },
  template: `
    @if (soloGrafica()) {
      <section class="min-w-0 rounded-xl border border-border bg-card p-3" data-slot="proyeccion-compacta">
        @if (fuente.cargando()) {
          <p class="text-sm text-muted-foreground" role="status">{{ t('loading') }}</p>
        } @else {
          <ng-container [ngTemplateOutlet]="proyeccionPrincipal" />
        }
      </section>
    } @else {
      <div class="grid h-full min-h-0 min-w-0 grid-cols-[minmax(0,1.75fr)_minmax(17rem,1fr)] gap-3">
        <div
          class="min-h-0 min-w-0 rounded-xl border border-border bg-card px-4 py-3"
          data-slot="lienzo-proyeccion"
          [class.overflow-y-auto]="!vistaAcotada()"
          [class.overflow-hidden]="vistaAcotada()"
          [class.flex]="vistaAcotada()"
          [class.flex-col]="vistaAcotada()"
        >
          <header class="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 class="text-base font-bold">{{ t('title') }}</h2>
              <p class="text-xs text-muted-foreground">{{ t('subtitle') }}</p>
            </div>
            <span class="rounded-md border border-border px-2 py-1 text-xs">{{
              t('currency', { currency: fuente.moneda() })
            }}</span>
          </header>
          @if (fuente.cargando()) {
            <div class="grid min-h-64 place-items-center rounded-xl border border-border" role="status">
              {{ t('loading') }}
            </div>
          } @else {
            <dl
              class="mb-3 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border bg-background/50"
              data-slot="indicadores-planificacion"
              data-tour="planificacion-resultados"
            >
              <div class="flex min-w-0 flex-wrap content-center items-center justify-between gap-x-2 gap-y-1 px-3 py-2">
                <dt class="text-xs font-medium text-muted-foreground">{{ t('cashNow') }}</dt>
                <dd
                  class="min-w-0 break-words font-semibold leading-tight tabular-nums"
                  [class]="compacto() ? 'text-sm' : 'text-lg'"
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
                  [class]="compacto() ? 'text-sm' : 'text-lg'"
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
                  [class]="compacto() ? 'text-sm' : 'text-lg'"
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
                [class]="compacto() ? 'h-auto! flex-wrap gap-y-1' : ''"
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
                  @if (perfil() === 'debt' && filaObjetivo()) {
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
                  <div class="my-2 flex flex-wrap items-center justify-between gap-2">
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
                    data-slot="desviaciones-ajustadas"
                  >
                    <p class="text-xs text-muted-foreground">{{ t('variancesHint') }}</p>
                    <div
                      class="grid min-h-0 min-w-0 auto-rows-fr gap-3"
                      [class]="filasObjetivo().length && filasDePresupuesto().length ? '@min-[720px]:grid-cols-2' : ''"
                    >
                      @if (filasObjetivo().length) {
                        <section class="flex min-h-0 min-w-0 flex-col rounded-lg border border-border p-2">
                          <h3 class="text-sm font-semibold">{{ o('goalGap') }}</h3>
                          <fin-chart
                            class="min-h-0!"
                            data-slot="desviacion-del-objetivo"
                            [option]="graficaBrecha()"
                            [height]="'fill'"
                            [ariaLabel]="o('goalGap')"
                            [zoomTemporal]="true"
                            [fechaDestacada]="finDelMesElegido()"
                            [zoomObjetivo]="contextoDelMesActivo()"
                            (pick)="elegirMes($event)"
                          />
                        </section>
                      }
                      @if (filasDePresupuesto().length) {
                        <section class="flex min-h-0 min-w-0 flex-col rounded-lg border border-border p-2">
                          <h3 class="text-sm font-semibold">{{ t('budget') }}</h3>
                          <fin-chart
                            class="min-h-0!"
                            data-slot="desviaciones-presupuesto"
                            [option]="graficaDeDesviaciones()"
                            [height]="'fill'"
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
                  [soloMetas]="perfil() !== 'debt'"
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
                  <fin-seccion-del-plan class="mt-3" [titulo]="o('categories')" [plegable]="true" [spartan]="true">
                    <fin-categorias-del-plan [meses]="meses()" [mesId]="mesElegidoParaObjetivo()" />
                  </fin-seccion-del-plan>
                }
              </div>
            </hlm-tabs>
          }
        </div>
        <aside
          class="min-h-0 min-w-0 overflow-y-auto rounded-xl border border-border bg-card px-3 py-3"
          data-slot="decision-del-mes"
        >
          <div class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 class="text-sm font-bold">{{ t('breakdown', { month: mesCorto(mesElegidoParaObjetivo()) }) }}</h2>
            @if (opcionesDeAnio().length) {
              <div class="ms-auto inline-flex shrink-0 items-center gap-2" data-slot="filtro-fechas-plan">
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
            @if (perfil() === 'debt' && filaObjetivo()) {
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
          <button hlmBtn type="button" variant="outline" size="sm" (click)="acercarAlMes(graficaPrincipal())">
            {{ o('zoomMonth') }}
          </button>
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
        <p class="text-xs text-muted-foreground">{{ o('zoomHint') }}</p>
        <div class="flex flex-wrap items-center gap-1">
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
          <button hlmBtn type="button" variant="ghost" size="sm" (click)="grafica.ajustarZoomTemporal('restaurar')">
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
      @if (perfil() === 'debt' && reservaDeMetasDelMes(); as reserva) {
        <p class="mt-1 text-xs">
          {{ o('reservedForGoals', { amount: f.money(reserva.reservado), free: f.money(reserva.cajaLibre) }) }}
        </p>
      }
      @if (filaObjetivo(); as fila) {
        <dl class="mt-1 grid grid-cols-2 gap-2 tabular-nums">
          @for (clave of columnasObjetivo(); track clave) {
            <div class="min-w-0">
              <dt class="text-xs text-muted-foreground">{{ o(clave) }}</dt>
              <dd class="break-words font-semibold">{{ numeroObjetivo(fila.valores[clave]) }}</dd>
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
  protected readonly meses = this.fuente.mesesProyectados;
  readonly soloGrafica = input(false);
  readonly compacto = input(false);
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
  protected readonly vistaAcotada = computed(() => this.vista() === 'detalle' || this.vista() === 'desviaciones');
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
      currencyDisplay: 'code',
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

  private readonly perfil = computed(() => this.f.sufijo(this.f.planningTab()));
  private readonly compraFinanciada = computed(() => this.perfil() === 'purchase' && this.f.compraCuotas() > 1);
  protected readonly tituloObjetivo = computed(() =>
    this.o(this.compraFinanciada() ? 'creditPurchase' : this.perfil()),
  );
  protected readonly explicacionObjetivo = computed(() =>
    this.o((this.compraFinanciada() ? 'creditPurchase' : this.perfil()) + 'Hint'),
  );
  protected readonly columnasObjetivo = computed<readonly string[]>(() => {
    switch (this.perfil()) {
      case 'debt':
        return [
          'saldoBase',
          'saldoPropuesto',
          'obligatorioBase',
          'obligatorio',
          'abono',
          'total',
          'intereses',
          'capital',
          'cargos',
        ];
      case 'investment':
        return ['invertido', 'ganancia', 'valor', 'restituido'];
      default:
        return this.compraFinanciada()
          ? ['saldoCompra', 'cuotaCompra', 'saldoCaja']
          : ['meta', 'apartado', 'aporte', 'pendiente', 'saldoCaja'];
    }
  });
  protected readonly filasObjetivo = computed<readonly FilaDeObjetivo[]>(() => {
    if (this.perfil() === 'debt') {
      if (!this.f.hayDeudas()) return [];
      return mesesConDeuda(this.fuente.pagosDelObjetivo().meses).map(({ id, base, propuesta }) => ({
        id,
        base: base.saldo,
        propuesta: propuesta.saldo,
        brecha: base.saldo - propuesta.saldo,
        valores: {
          saldoBase: base.saldo,
          saldoPropuesto: propuesta.saldo,
          obligatorioBase: base.obligatorio,
          obligatorio: propuesta.obligatorio,
          abono: propuesta.abono,
          total: propuesta.total,
          intereses: propuesta.intereses,
          capital: propuesta.capital,
          cargos: propuesta.cargos,
        },
      }));
    }
    if (this.perfil() === 'investment') {
      const cdt = this.fuente.objetivoDeCdt();
      if (!cdt) return [];
      const filas = cdt.puntos.map((p) => ({
        id: p.id,
        base: cdt.mesConstitucion && p.id >= cdt.mesConstitucion ? cdt.capital : 0,
        propuesta: p.valorContratado,
        brecha: p.valorContratado > 0 ? p.valorContratado - cdt.capital : -cdt.faltante,
        valores: {
          invertido: p.capitalInvertido,
          ganancia: p.valorContratado > 0 ? p.valorContratado - cdt.capital : 0,
          valor: p.valorContratado,
          restituido: p.restituido,
        },
      }));
      if (cdt.mesVencimiento && !filas.some((m) => m.id === cdt.mesVencimiento) && cdt.valorAlVencimiento != null) {
        filas.push({
          id: cdt.mesVencimiento,
          base: cdt.capital,
          propuesta: cdt.valorAlVencimiento,
          brecha: cdt.rendimiento ?? 0,
          valores: {
            invertido: 0,
            ganancia: cdt.rendimiento ?? 0,
            valor: cdt.valorAlVencimiento,
            restituido: cdt.valorAlVencimiento,
          },
        });
      }
      return filas;
    }
    if (this.compraFinanciada()) {
      const serie = this.f.escenario().deudas.find((d) => d.id === 'compra:simulada');
      if (!serie) return [];
      return this.meses().map((m, i) => {
        const saldo = serie.saldo[i] ?? 0,
          cuota = (serie.capital[i] ?? 0) + (serie.interes[i] ?? 0);
        return {
          id: m.id,
          base: 0,
          propuesta: saldo,
          brecha: m.saldoPropuesto - m.saldo,
          valores: { saldoCompra: saldo, cuotaCompra: cuota, saldoCaja: m.saldoPropuesto },
        };
      });
    }
    const ahorro = this.fuente.objetivoDeAhorro();
    if (!ahorro) return [];
    return ahorro.puntos.map((p) => ({
      id: p.id,
      base: ahorro.objetivo,
      propuesta: p.acumulado,
      brecha: p.faltante,
      valores: {
        meta: ahorro.objetivo,
        apartado: p.acumulado,
        aporte: p.aporte,
        pendiente: p.faltante,
        saldoCaja: p.cajaLibre,
      },
    }));
  });
  protected readonly reservaDeMetasDelMes = computed(() =>
    this.fuente.reservasDelPlanDeDeuda().find((m) => m.id === this.mesElegidoParaObjetivo()),
  );
  protected readonly filaObjetivo = computed(() =>
    this.filasObjetivo().find((f) => f.id === this.mesElegidoParaObjetivo()),
  );
  readonly metricasVerificadas = computed<readonly Metrica[]>(() => {
    const fila = this.filaObjetivo();
    if (!fila) return [];
    const claves =
      this.perfil() === 'debt'
        ? ['saldoPropuesto', 'total', 'abono', 'intereses']
        : this.perfil() === 'investment'
          ? ['invertido', 'ganancia', 'valor', 'restituido']
          : this.compraFinanciada()
            ? ['saldoCompra', 'cuotaCompra', 'saldoCaja']
            : ['meta', 'aporte', 'pendiente', 'saldoCaja'];
    return claves.map((clave) => ({
      label: this.o(clave),
      value: this.numeroObjetivo(fila.valores[clave]),
      hint: this.mesCorto(fila.id),
    }));
  });

  readonly instantaneaDeDeuda = computed(() => {
    if (this.perfil() !== 'debt' || !this.filasObjetivo().length) return null;
    const meses = this.fuente.pagosDelObjetivo().meses;
    return {
      mesesDeProyeccion: meses.map((m) => m.id),
      saldoTotal: meses.map((m) => m.propuesta.saldo),
      ahorroAcumulado: [],
      flujoLibre: [],
    };
  });
  protected readonly mensajeObjetivo = computed(() => {
    if (this.perfil() === 'debt') {
      const resultado = this.fuente.pagosDelObjetivo();
      if (!this.f.hayDeudas()) return '';
      const fila = resultado.meses.find((f) => f.id === this.mesElegidoParaObjetivo());
      const fecha = fila?.propuesta.datosIncompletos
        ? this.o('incomplete')
        : this.o('debtEnd', {
            base: this.mesCorto(resultado.mesSinDeudaBase ?? '') || this.o('horizon'),
            proposal: this.mesCorto(resultado.mesSinDeudaPropuesta ?? '') || this.o('horizon'),
          });
      return fecha;
    }
    if (this.perfil() === 'investment') {
      const cdt = this.fuente.objetivoDeCdt();
      if (!cdt) return '';
      return cdt.mesVencimiento
        ? this.o('maturity', { month: this.mesCorto(cdt.mesVencimiento), amount: this.f.money(cdt.rendimiento ?? 0) })
        : this.o('goalMissing', { amount: this.f.money(cdt.faltante) });
    }
    const ahorro = this.fuente.objetivoDeAhorro();
    if (!ahorro) return this.compraFinanciada() ? this.o('creditPurchaseHint') : '';
    const falta = ahorro.faltanteEnFecha ?? ahorro.faltante;
    return ahorro.mesAlcanzado
      ? this.o('goalReached', { month: this.mesCorto(ahorro.mesAlcanzado) }) +
          (falta > 0 ? ' ' + this.o('goalAtDate', { amount: this.f.money(falta) }) : '')
      : this.o('goalMissing', { amount: this.f.money(ahorro.faltante) });
  });

  protected readonly graficaObjetivo = computed(() => {
    const nombres =
      this.perfil() === 'debt'
        ? [this.o('saldoBase'), this.o('saldoPropuesto')]
        : this.perfil() === 'investment'
          ? [this.o('principal'), this.o('valor')]
          : this.compraFinanciada()
            ? [this.o('withoutPurchase'), this.o('saldoCompra')]
            : [this.o('meta'), this.o('apartado')];
    return this.trazarObjetivo([
      [nombres[0], (f) => f.base],
      [nombres[1], (f) => f.propuesta],
    ]);
  });
  protected readonly graficaBrecha = computed(() => this.trazarObjetivo([[this.o('goalGap'), (f) => f.brecha]]));
  protected readonly escenariosDelObjetivo = computed(() => {
    const guardados =
      this.perfil() === 'debt' ? this.f.escenariosGuardados().filter((g) => g.mesesDeProyeccion?.length) : [];
    const comparacion = guardados.length
      ? [
          {
            id: 'otros-escenarios-de-deuda',
            etiqueta: this.i18n.t('planning.sim.chart.compare'),
            grafica: this.trazarObjetivo([
              [this.o('saldoBase'), (f) => f.base],
              [this.o('saldoPropuesto'), (f) => f.propuesta],
              ...guardados.map(
                (guardado) =>
                  [
                    guardado.nombre,
                    (fila: FilaDeObjetivo) =>
                      guardado.saldoTotal[guardado.mesesDeProyeccion?.indexOf(fila.id) ?? -1] ?? null,
                  ] as const,
              ),
            ]),
          },
        ]
      : [];
    const curvas =
      this.perfil() === 'debt'
        ? [
            {
              id: 'objetivo-pagos',
              etiqueta: this.o('total'),
              grafica: this.trazarObjetivo([
                [this.o('obligatorioBase'), (f) => f.valores['obligatorioBase']],
                [this.o('total'), (f) => f.valores['total']],
              ]),
            },
            {
              id: 'objetivo-interes',
              etiqueta: this.o('intereses'),
              grafica: this.trazarObjetivo([
                [this.o('intereses'), (f) => f.valores['intereses']],
                [this.o('capital'), (f) => f.valores['capital']],
              ]),
            },
          ]
        : [];
    return [
      { id: 'contexto-objetivo', etiqueta: this.tituloObjetivo(), grafica: this.graficaObjetivo() },
      ...curvas,
      ...comparacion,
      { id: 'contexto-brecha', etiqueta: this.o('goalGap'), grafica: this.graficaBrecha() },
      { id: 'contexto-caja', etiqueta: this.o('cash'), grafica: this.grafica() },
    ];
  });
  private trazarObjetivo(
    lineas: readonly (readonly [string, (f: FilaDeObjetivo, i: number) => number | null])[],
  ): ChartOption {
    const tema = this.tema.palette();
    const filas = this.filasObjetivo();
    return {
      animation: false,
      color: [tema.muted, tema.accent],
      ...escalaTemporalDelPlan(
        filas.map((f) => f.id),
        this.f.locale(),
        tema.muted,
        tema.surface,
      ),
      grid: { top: 36, left: 12, right: 12, bottom: 36, containLabel: true },
      legend: { top: 0, textStyle: { color: tema.text } },
      tooltip: { trigger: 'axis', valueFormatter: (valor: unknown) => this.formatearImporteTemporal(valor) },
      yAxis: {
        type: 'value',
        axisLabel: { color: tema.muted, formatter: (valor: number) => this.f.compactMoney(valor) },
      },
      series: lineas.map(([name, dato], i) => ({
        name,
        type: 'line' as const,
        symbol: 'circle',
        ...(!i ? franjaDelMes(this.mesElegidoParaObjetivo(), tema.accent) : {}),
        lineStyle: { type: i === 0 && lineas.length > 1 ? ('dashed' as const) : ('solid' as const) },
        data: filas.map((f, j) => ({
          id: f.id,
          value: [cierreDelMes(f.id), dato(f, j)],
          symbolSize: f.id === this.mesElegidoParaObjetivo() ? 10 : 4,
        })),
      })),
    };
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
