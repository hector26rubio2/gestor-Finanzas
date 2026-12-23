import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { UiSelectComponent } from '@ui/select';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { HlmInput } from '@spartan-ng/helm/input';
import { HlmCard } from '@spartan-ng/helm/card';
import { esMesDeReporte } from '../../../dominio/periodo-de-reporte';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import type { Rango } from '@shared/historia';
import type { ComparacionDeReporte } from '../../../dominio/comparacion-de-periodos';
import { IconComponent } from '@ui/icon';

import { SkeletonComponent } from '@ui/skeleton';
import { ErrorDeReporteComponent } from '../../../componentes/error-de-reporte';
import { CalidadYPicosDeReportesComponent } from '../../../componentes/calidad-y-picos-de-reportes/calidad-y-picos-de-reportes';
import { ProyeccionYRecurrenciasDeReportesComponent } from '../../../componentes/proyeccion-y-recurrencias-de-reportes/proyeccion-y-recurrencias-de-reportes';
import { LecturaFinancieraDeReportesComponent } from '../../../componentes/lectura-financiera-de-reportes/lectura-financiera-de-reportes';
import { ReportsFachada } from '../../../reports.fachada';
import { IndicadoresDeReportesComponent } from '../../../componentes/indicadores-de-reportes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../../../componentes/pestanas-de-reportes/pestanas-de-reportes';
import { ComparacionDeResumenComponent } from '../../../componentes/detalle-de-reportes/comparacion-de-resumen';
import { PosicionDeReportesComponent } from '../../../componentes/posicion-de-reportes/posicion-de-reportes';
import { ReporteComponent } from '../../../componentes/reporte/reporte';
import {
  TrazabilidadDeResumenComponent,
  type SeleccionDeResumen,
} from '../../../componentes/detalle-de-reportes/trazabilidad-de-resumen';
import { CreadorDeInformeComponent } from '../../../componentes/creador-de-informe/creador-de-informe';
import { SeccionExploradorComponent } from '../../../componentes/seccion-explorador/seccion-explorador';

@Component({
  selector: 'app-reports-ultra',
  imports: [
    HlmTooltip,
    FormsModule,
    UiSelectComponent,
    HlmButton,
    HlmCard,
    HlmInput,
    IconComponent,

    SkeletonComponent,
    ErrorDeReporteComponent,
    IndicadoresDeReportesComponent,
    PestanasDeReportesComponent,
    ReporteComponent,
    PosicionDeReportesComponent,
    SeccionExploradorComponent,
    CreadorDeInformeComponent,
    TrazabilidadDeResumenComponent,
    ComparacionDeResumenComponent,
    LecturaFinancieraDeReportesComponent,
    CalidadYPicosDeReportesComponent,
    ProyeccionYRecurrenciasDeReportesComponent,
  ],
  styles: [
    `
      :host .reportes-fijar {
        color: var(--text);
        background-color: var(--surface);
        border-color: var(--muted);
        transition: none;
      }
      :host .reportes-fijar:hover {
        background-color: var(--panel);
      }
    `,
  ],

  template: `
    <div
      class="flex min-w-0 flex-none flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-2 py-1"
      data-slot="barra-de-filtros"
    >
      <fin-pestanas-de-reportes [compacto]="true" />
      @if (f.seccion() === 'summary') {
        @if (graficasPrincipales().length > 1) {
          <fin-select
            class="w-48"
            [compacto]="true"
            [options]="graficasPrincipales()"
            [ariaLabel]="i18n.t('reports.charts.label')"
            [ngModel]="graficaActiva() ?? ''"
            (ngModelChange)="cambiarGrafica($event)"
          />
        }

        <div
          class="ms-auto flex min-w-0 flex-wrap items-center gap-2"
          [class]="tableta() ? 'basis-full' : compacto() ? 'max-[1599px]:basis-full' : ''"
          data-tour="reportes-periodo"
        >
          <span class="text-xs font-medium text-muted-foreground">{{ i18n.t('reports.overview.periodLabel') }}</span>
          <fin-select
            class="w-24"
            [compacto]="true"
            [options]="aniosDeReporte()"
            [ariaLabel]="i18n.t('reports.overview.year')"
            [ngModel]="f.mesDeCorte().slice(0, 4)"
            (ngModelChange)="cambiarAnio($event)"
          />
          <fin-select
            class="w-36"
            [compacto]="true"
            [options]="mesesDeReporte()"
            [ariaLabel]="i18n.t('reports.overview.month')"
            [ngModel]="f.mesDeCorte().slice(5)"
            (ngModelChange)="cambiarMes($event)"
          />
          <fin-select
            class="w-36"
            [compacto]="true"
            [options]="opcionesDeRango()"
            [ariaLabel]="i18n.t('reports.periodSelectAriaLabel')"
            [ngModel]="f.reportPeriod()"
            (ngModelChange)="f.reportPeriod.set($event)"
          />
          @if (f.esHistorico()) {
            <button
              hlmBtn
              variant="ghost"
              size="sm"
              type="button"
              class="cursor-pointer"
              (click)="f.mesPedido.set('actual')"
            >
              {{ i18n.t('reports.overview.today') }}
            </button>
          }
          @if (f.comparacionDisponible()) {
            <fin-select
              class="w-52"
              [compacto]="true"
              [options]="modosComparacion()"
              [ariaLabel]="i18n.t('reports.comparison.title')"
              [ngModel]="f.comparacionModo()"
              (ngModelChange)="cambiarComparacion($event)"
            />
          }
          @if (f.can(f.P.reportes.exportar)) {
            <button
              hlmBtn
              variant="outline"
              size="sm"
              type="button"
              data-slot="exportar"
              data-tour="reportes-exportar"
              [attr.aria-label]="i18n.t('reports.exportButton')"
              [hlmTooltip]="i18n.t('reports.exportButton')"
              [disabled]="f.exportacionBloqueada()"
              (click)="f.exportReport()"
            >
              <fin-icon name="download" /> CSV
            </button>
          }
        </div>
      }
    </div>
    <div class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" data-slot="lienzo-de-reportes">
      @if (f.seccion() === 'summary') {
        @if (f.errorDeCarga()) {
          <fin-error-de-reporte (reintentar)="f.reintentar()" />
        } @else if (f.cargando()) {
          <fin-skeleton tipo="kpi" [filas]="4" />
          <fin-skeleton tipo="grafica" />
        } @else {
          @if (f.parcial()) {
            <p role="status" class="rounded-lg border border-border bg-muted p-3 font-semibold">
              {{ i18n.t('reports.partialWarning') }}
            </p>
          }

          <div class="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden" data-slot="reportes-panel-resumen">
            <div
              class="flex flex-none items-center gap-1 rounded-xl border border-border bg-card px-1 py-1"
              role="group"
              [attr.aria-label]="i18n.t('reports.panels.label')"
              data-slot="reportes-control-panel"
            >
              <button
                hlmBtn
                variant="ghost"
                size="sm"
                type="button"
                class="cursor-pointer disabled:cursor-default"
                [disabled]="indiceDePanel() <= 0"
                [attr.aria-label]="i18n.t('carousel.previous')"
                (click)="avanzarPanel(-1)"
              >
                <fin-icon name="previous" />
              </button>
              <div
                #pista
                class="flex min-w-0 flex-1 snap-x items-center gap-1 overflow-x-auto whitespace-nowrap"
                [class]="tableta() ? 'no-scrollbar overscroll-x-contain' : '[scrollbar-width:thin]'"
              >
                @for (opcion of paneles(); track opcion.value) {
                  <button
                    hlmBtn
                    [variant]="panel() === opcion.value ? 'secondary' : 'ghost'"
                    size="sm"
                    type="button"
                    class="min-w-max flex-auto cursor-pointer snap-start"
                    [attr.data-report-panel]="opcion.value"
                    [attr.aria-pressed]="panel() === opcion.value"
                    (click)="cambiarPanel(opcion.value)"
                  >
                    {{ opcion.label }}
                  </button>
                }
              </div>
              <button
                hlmBtn
                variant="ghost"
                size="sm"
                type="button"
                class="cursor-pointer disabled:cursor-default"
                [disabled]="indiceDePanel() >= paneles().length - 1"
                [attr.aria-label]="i18n.t('carousel.next')"
                (click)="avanzarPanel(1)"
              >
                <fin-icon name="next" />
              </button>
            </div>
            <fin-indicadores-de-reportes
              class="flex-none"
              [columnas]="apilarEnTableta() ? 2 : 4"
              [sinTruncar]="tableta()"
              [compacto]="true"
            />
            <div
              #lienzoResumen
              class="grid min-h-0 min-w-0 flex-1 gap-3"
              [class]="
                apilarEnTableta()
                  ? 'grid-cols-1 content-start auto-rows-max overflow-y-auto overscroll-contain'
                  : !hayColumnaGrafica()
                    ? 'grid-cols-1 overflow-hidden'
                    : panel() === 'posicion'
                      ? compacto()
                        ? 'grid-cols-[minmax(0,1fr)_minmax(0,2fr)] overflow-hidden'
                        : 'grid-cols-[minmax(0,1fr)_minmax(0,3fr)] overflow-hidden'
                      : compacto()
                        ? 'grid-cols-[minmax(0,5fr)_minmax(0,6fr)] overflow-hidden'
                        : 'grid-cols-[minmax(0,2fr)_minmax(0,3fr)] overflow-hidden'
              "
              data-slot="rejilla-de-reportes"
            >
              @if (hayColumnaGrafica()) {
                <div
                  class="grid min-h-0 min-w-0 content-start gap-2 pe-1"
                  [class]="
                    apilarEnTableta()
                      ? 'overflow-visible [&_[data-slot=tabla-equivalente]]:max-h-none! [&_[data-slot=tabla-equivalente]]:overflow-visible!'
                      : 'overflow-y-auto overscroll-contain'
                  "
                  data-slot="reportes-graficas"
                >
                  @if (graficaActiva(); as grafica) {
                    <section class="min-w-0" data-slot="reportes-principal">
                      <fin-reporte
                        [clave]="grafica"
                        [altura]="grafica === 'ingresos' ? 205 : 290"
                        [controlesDeSerie]="grafica === 'ingresos'"
                        [conTabla]="true"
                        [trazable]="true"
                        (detalleElegido)="abrirDetalle($event)"
                      />
                    </section>
                  }
                  @if (f.reportesVisibles().includes('categorias')) {
                    <fin-reporte
                      clave="categorias"
                      [altura]="188"
                      [conTabla]="true"
                      [trazable]="true"
                      (detalleElegido)="abrirDetalle($event)"
                    />
                  }
                  @if (f.reportesVisibles().includes('hallazgos')) {
                    <fin-reporte
                      clave="hallazgos"
                      [altura]="180"
                      [hallazgosAccionables]="true"
                      [trazable]="true"
                      (detalleElegido)="abrirDetalle($event)"
                      (comparacionSolicitada)="cambiarPanel('comparacion')"
                      (calidadSolicitada)="cambiarPanel('analisis')"
                    />
                  }
                </div>
              }
              <aside
                class="flex min-h-0 min-w-0 flex-col rounded-xl border border-border bg-card"
                #panelContexto
                data-slot="panel-lateral-reportes"
              >
                @if (panel() !== 'comparacion' && comparacionFija(); as fija) {
                  <section
                    class="relative flex-none border-b border-border p-2"
                    [class]="apilarEnTableta() ? '' : 'max-h-[40%] overflow-y-auto overscroll-contain'"
                    data-slot="comparacion-fijada"
                  >
                    <button
                      hlmBtn
                      variant="outline"
                      size="sm"
                      type="button"
                      class="reportes-fijar absolute end-10 top-3 z-10 cursor-pointer"
                      aria-pressed="true"
                      (click)="comparacionFija.set(null)"
                    >
                      {{ i18n.t('reports.comparison.unpin') }}
                    </button>
                    <fin-comparacion-de-resumen [fijada]="fija.principal" [baseFijada]="fija.base" />
                    @if (fija.adicional) {
                      <fin-comparacion-de-resumen
                        [adicional]="true"
                        [fijada]="fija.adicional"
                        [baseFijada]="fija.base"
                      />
                    }
                  </section>
                }
                @if (panel() === 'comparacion' && f.comparacionDisponible()) {
                  <section
                    hlmCard
                    class="mx-2 mt-2 flex-none shrink-0 gap-2 border-primary/20 bg-muted/35 p-3"
                    [class]="
                      compacto() && !apilarEnTableta()
                        ? 'min-h-0 max-h-[56%] overflow-y-auto overscroll-contain'
                        : 'min-h-fit'
                    "
                    data-slot="comparar-controles"
                  >
                    <header class="flex flex-wrap items-center justify-between gap-2">
                      <h2 class="text-sm font-semibold">{{ i18n.t('reports.compare.change') }}</h2>
                      <div class="ms-auto flex items-center gap-2">
                        <span class="text-xs font-medium text-muted-foreground">{{
                          i18n.t('reports.compare.length')
                        }}</span>
                        <fin-select
                          class="w-36"
                          [compacto]="true"
                          [options]="opcionesComparativas()"
                          [ariaLabel]="i18n.t('reports.compare.length')"
                          [ngModel]="f.reportPeriod()"
                          (ngModelChange)="f.reportPeriod.set($event)"
                        />
                      </div>
                      @if (comparacionFija() || f.rangoComparativo()) {
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          class="reportes-fijar cursor-pointer"
                          [attr.aria-pressed]="!!comparacionFija()"
                          [disabled]="
                            !comparacionFija() &&
                            (f.comparacion()?.estado !== 'lista' ||
                              (!!f.comparacionAdicional() && f.comparacionAdicional()?.estado !== 'lista'))
                          "
                          [hlmTooltip]="i18n.t('reports.compare.pinHelp')"
                          (click)="alternarFijacion()"
                        >
                          {{ i18n.t(comparacionFija() ? 'reports.comparison.unpin' : 'reports.comparison.pin') }}
                        </button>
                      }
                    </header>
                    <p class="text-xs text-muted-foreground">{{ i18n.t('reports.compare.howToRead') }}</p>
                    <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] items-end gap-2">
                      <label class="grid min-w-0 gap-1 text-xs font-medium">
                        {{ i18n.t('reports.compare.baseMonth') }}
                        <input
                          hlmInput
                          type="month"
                          class="h-9 w-full"
                          min="1900-01"
                          [max]="f.hoy().slice(0, 7)"
                          [value]="f.mesDeCorte()"
                          (change)="elegirMesBase($event)"
                        />
                      </label>
                      <label class="grid min-w-0 gap-1 text-xs font-medium">
                        {{ i18n.t('reports.compare.referenceMonth') }}
                        <input
                          hlmInput
                          type="month"
                          class="h-9 w-full"
                          min="1900-01"
                          [max]="f.hoy().slice(0, 7)"
                          [value]="
                            f.comparacionModo() === 'personalizado'
                              ? f.mesReferencia()
                              : (f.rangoComparativo()?.end?.slice(0, 7) ?? '')
                          "
                          (change)="elegirReferencia($event)"
                        />
                      </label>
                      <label class="grid min-w-0 gap-1 text-xs font-medium">
                        {{ i18n.t('reports.compare.secondMonth') }}
                        <input
                          hlmInput
                          type="month"
                          class="h-9 w-full"
                          min="1900-01"
                          [max]="f.hoy().slice(0, 7)"
                          [value]="f.mesReferenciaAdicional()"
                          (change)="elegirReferencia($event, true)"
                        />
                      </label>
                    </div>
                    <p class="text-xs text-muted-foreground">{{ i18n.t('reports.compare.closingMonths') }}</p>
                    <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2">
                      <div data-slot="comparar-rango-base" class="min-w-0 text-xs tabular-nums text-muted-foreground">
                        <span class="font-medium">{{ i18n.t('reports.compare.base') }}:</span>
                        @if (f.rangoDelReporte(); as rango) {
                          <span> {{ rango.start }} – {{ rango.end }}</span>
                        } @else {
                          <span> –</span>
                        }
                      </div>
                      <div data-slot="comparar-rango-a" class="min-w-0 text-xs tabular-nums text-muted-foreground">
                        <span class="font-medium">{{ i18n.t('reports.compare.referenceA') }}:</span>
                        @if (f.rangoComparativo(); as rango) {
                          <span> {{ rango.start }} – {{ rango.end }}</span>
                        } @else {
                          <span> –</span>
                        }
                      </div>
                      <div data-slot="comparar-rango-b" class="min-w-0 text-xs tabular-nums text-muted-foreground">
                        <span class="font-medium">{{ i18n.t('reports.compare.referenceB') }}:</span>
                        @if (f.rangoComparativoAdicional(); as rango) {
                          <span> {{ rango.start }} – {{ rango.end }}</span>
                        } @else {
                          <span> –</span>
                        }
                      </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <button
                        hlmBtn
                        variant="outline"
                        size="sm"
                        type="button"
                        class="cursor-pointer"
                        [attr.aria-pressed]="f.comparacionModo() === 'anterior'"
                        (click)="cambiarComparacion('anterior')"
                      >
                        {{ i18n.t('reports.comparison.previous') }}
                      </button>
                      <button
                        hlmBtn
                        variant="outline"
                        size="sm"
                        type="button"
                        class="cursor-pointer"
                        [attr.aria-pressed]="f.comparacionModo() === 'anioAnterior'"
                        (click)="cambiarComparacion('anioAnterior')"
                      >
                        {{ i18n.t('reports.comparison.lastYear') }}
                      </button>
                      <button
                        hlmBtn
                        variant="secondary"
                        size="sm"
                        type="button"
                        class="cursor-pointer disabled:cursor-default"
                        [disabled]="!f.rangoComparativo()"
                        (click)="intercambiarPeriodos()"
                      >
                        {{ i18n.t('reports.compare.swap') }}
                      </button>
                      @if (f.mesReferenciaAdicional()) {
                        <button
                          hlmBtn
                          variant="ghost"
                          size="sm"
                          type="button"
                          class="cursor-pointer"
                          (click)="f.mesReferenciaAdicional.set('')"
                        >
                          {{ i18n.t('reports.compare.clearSecond') }}
                        </button>
                      }
                    </div>
                    @if (
                      (f.comparacionModo() === 'personalizado' && !f.rangoComparativo()) ||
                      (f.mesReferenciaAdicional() && !f.rangoComparativoAdicional())
                    ) {
                      <p role="status" class="text-xs text-muted-foreground">
                        {{ i18n.t('reports.compare.distinct') }}
                      </p>
                    }
                  </section>
                }
                <div
                  #contexto
                  class="grid min-h-0 min-w-0 flex-1 content-start gap-2 p-2"
                  [class]="apilarEnTableta() ? 'overflow-visible' : 'overflow-y-auto overscroll-contain'"
                  data-slot="reportes-contexto"
                >
                  @if (f.can(f.P.movimientos.ver) && detalle(); as seleccion) {
                    <fin-trazabilidad-de-resumen [seleccion]="seleccion" (cerrar)="cerrarDetalle()" />
                  }
                  @switch (panel()) {
                    @case ('resumen') {
                      @if (f.comparacionDisponible() && f.comparacionModo() !== 'ninguna' && !comparacionFija()) {
                        <button
                          hlmBtn
                          variant="outline"
                          size="sm"
                          type="button"
                          class="w-fit cursor-pointer"
                          (click)="cambiarPanel('comparacion')"
                        >
                          {{ i18n.t('reports.compare.change') }}
                        </button>
                        <fin-comparacion-de-resumen (detalleElegido)="abrirDetalle($event)" />
                      }
                      <fin-lectura-financiera-de-reportes [colapsable]="true" [inicioPlegado]="true" />
                    }
                    @case ('prevision') {
                      <fin-proyeccion-y-recurrencias-de-reportes data-slot="reportes-prevision" />
                    }
                    @case ('comparacion') {
                      @if (f.rangoComparativo()) {
                        <fin-comparacion-de-resumen (detalleElegido)="abrirDetalle($event)" />
                      }
                      @if (f.rangoComparativoAdicional()) {
                        <fin-comparacion-de-resumen [adicional]="true" (detalleElegido)="abrirDetalle($event)" />
                      }
                    }
                    @case ('finanzas') {
                      <section class="min-w-0" data-slot="reportes-panel-finanzas">
                        <fin-lectura-financiera-de-reportes [colapsable]="true" />
                      </section>
                    }
                    @case ('analisis') {
                      <div class="grid min-w-0 gap-2" data-slot="reportes-analisis">
                        <fin-calidad-y-picos-de-reportes
                          class="block min-w-0"
                          [diaActivo]="diaActivo()"
                          (diaElegido)="verDia($event)"
                        >
                          @if (diaActivo(); as dia) {
                            <fin-trazabilidad-de-resumen
                              [seleccion]="{ tipo: 'dia', clave: dia, etiqueta: dia }"
                              (cerrar)="diaActivo.set(null)"
                              data-slot="reportes-movimientos-del-dia"
                            />
                          }
                        </fin-calidad-y-picos-de-reportes>
                      </div>
                    }
                    @case ('posicion') {
                      <fin-posicion-de-reportes data-slot="reportes-secundarios" />
                    }
                  }
                </div>
              </aside>
            </div>
          </div>
        }
      } @else if (f.seccion() === 'builder' && f.puedeCrearInforme()) {
        <fin-creador-de-informe data-slot="seccion-crear-informe" class="block min-h-0 min-w-0 flex-1 overflow-auto" />
      } @else {
        <fin-seccion-explorador class="min-h-0 flex-1 overflow-hidden" [estructuraDeEscritorio]="tableta()" />
      }
    </div>
  `,
  host: {
    class: 'flex h-full min-h-0 min-w-0 flex-col gap-2',
    '[attr.data-slot]': "compacto() ? 'reportes-vista-compacta' : 'reportes-ultra'",
  },
})
export class ReportsUltraComponent {
  readonly compacto = input(false);
  readonly tableta = input(false);
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  protected readonly apilarEnTableta = computed(() => this.tableta() && !this.f.horizontal());
  protected readonly detalle = linkedSignal<ReturnType<ReportsFachada['rangoDelReporte']>, SeleccionDeResumen | null>({
    source: this.f.rangoDelReporte,
    computation: () => null,
  });

  protected readonly panel = linkedSignal({
    source: () => [this.f.comparacionModo(), this.f.comparacionDisponible()] as const,
    computation: (
      [modo, disponible],
      anterior,
    ): 'resumen' | 'finanzas' | 'analisis' | 'posicion' | 'comparacion' | 'prevision' =>
      disponible && modo !== 'ninguna'
        ? 'comparacion'
        : !disponible && anterior?.value === 'comparacion'
          ? 'resumen'
          : (anterior?.value ?? 'resumen'),
  });
  protected readonly paneles = computed(() => [
    { value: 'resumen', label: this.i18n.t('reports.panels.summary') },
    ...(this.puedeVerFlujo() ? [{ value: 'finanzas', label: this.i18n.t('reports.panels.finance') }] : []),
    ...(this.f.can(this.f.P.movimientos.ver)
      ? [{ value: 'analisis', label: this.i18n.t('reports.panels.analysis') }]
      : []),
    ...(this.f.comparacionDisponible()
      ? [{ value: 'comparacion', label: this.i18n.t('reports.overview.compare') }]
      : []),
    ...(this.f.can(this.f.P.reportes.comparativo.ver) ||
    (this.f.can(this.f.P.reportes.hallazgos.ver) && this.f.can(this.f.P.movimientos.ver))
      ? [{ value: 'prevision', label: this.i18n.t('reports.overview.forecast') }]
      : []),
    ...(this.f.reportesVisibles().some((clave) => clave === 'deuda' || clave === 'patrimonio')
      ? [{ value: 'posicion', label: this.i18n.t('reports.panels.position') }]
      : []),
  ]);
  protected readonly aniosDeReporte = computed(() => {
    const anio = Number(this.f.hoy().slice(0, 4));
    return Array.from({ length: anio - 1899 }, (_, indice) => {
      const value = String(anio - indice);
      return { value, label: value };
    });
  });
  protected readonly mesesDeReporte = computed(() => {
    const [anioActual, mesActual] = this.f.hoy().split('-');
    const maximo = this.f.mesDeCorte().startsWith(anioActual) ? Number(mesActual) : 12;
    const formato = new Intl.DateTimeFormat(this.f.locale(), { month: 'long', timeZone: 'UTC' });
    return Array.from({ length: maximo }, (_, indice) => ({
      value: String(indice + 1).padStart(2, '0'),
      label: formato.format(new Date(Date.UTC(2020, indice, 1))),
    }));
  });

  protected cambiarAnio(anio: string): void {
    if (!this.aniosDeReporte().some(({ value }) => anio === value)) return;
    const mes = this.f.mesDeCorte().slice(5);
    const elegido = `${anio}-${mes}`;
    const actual = this.f.hoy().slice(0, 7);
    this.f.mesPedido.set(elegido >= actual ? 'actual' : elegido);
  }

  protected cambiarMes(mes: string): void {
    if (!this.mesesDeReporte().some(({ value }) => mes === value)) return;
    const elegido = `${this.f.mesDeCorte().slice(0, 4)}-${mes}`;
    this.f.mesPedido.set(elegido === this.f.hoy().slice(0, 7) ? 'actual' : elegido);
  }
  protected readonly opcionesDeRango = computed(() =>
    [
      ...this.f
        .reportPeriodOptions()
        .map((opcion) =>
          opcion.value === '1' ? { ...opcion, label: this.i18n.t('reports.overview.oneMonth') } : opcion,
        ),
      { value: '4', label: this.i18n.t('planning.sim.months', { count: 4 }) },
    ].sort((a, b) => Number(a.value) - Number(b.value)),
  );
  protected readonly opcionesComparativas = computed(() =>
    this.opcionesDeRango().map((opcion) => ({
      ...opcion,
      label:
        opcion.value === '1'
          ? this.i18n.t('reports.overview.oneMonth')
          : this.i18n.t('planning.sim.months', { count: Number(opcion.value) }),
    })),
  );
  private readonly graficaPedida = signal<'ingresos' | 'tendencia'>('ingresos');
  protected readonly graficasPrincipales = computed(() =>
    [
      { value: 'ingresos' as const, label: this.i18n.t('reports.incomeExpense.title') },
      { value: 'tendencia' as const, label: this.i18n.t('reports.trend.title') },
    ].filter((grafica) => this.f.reportesVisibles().includes(grafica.value)),
  );
  protected readonly graficaActiva = computed(
    () =>
      this.graficasPrincipales().find((g) => g.value === this.graficaPedida())?.value ??
      this.graficasPrincipales()[0]?.value,
  );
  protected readonly hayColumnaGrafica = computed(
    () =>
      Boolean(this.graficaActiva()) ||
      this.f.reportesVisibles().some((clave) => clave === 'categorias' || clave === 'hallazgos'),
  );
  protected readonly puedeVerFlujo = computed(
    () =>
      this.f.can(this.f.P.cuentas.categorias.listar) ||
      this.f.reportesVisibles().some((clave) => clave === 'ingresos' || clave === 'deuda' || clave === 'patrimonio'),
  );
  private readonly store = inject(AppStore);
  protected readonly comparacionFija = linkedSignal(
    (): {
      base: Rango;
      principal: ComparacionDeReporte;
      adicional: ComparacionDeReporte | null;
    } | null => {
      // El alcance cambia cuando se reemplaza la sesion o la organizacion activa.
      this.store.user();
      this.store.organization();
      this.f.can(this.f.P.reportes.comparativo.ver);
      this.f.can(this.f.P.reportes.categorias.ver);
      this.f.can(this.f.P.movimientos.ver);
      return null;
    },
  );
  protected alternarFijacion(): void {
    if (this.comparacionFija()) {
      this.comparacionFija.set(null);
      return;
    }
    const principal = this.f.comparacion();
    const adicional = this.f.comparacionAdicional();
    if (principal?.estado !== 'lista' || (adicional && adicional.estado !== 'lista')) return;
    this.comparacionFija.set({ base: this.f.rangoDelReporte(), principal, adicional });
  }

  private readonly pista = viewChild<ElementRef<HTMLElement>>('pista');
  private readonly injector = inject(Injector);
  private readonly lienzoResumen = viewChild<ElementRef<HTMLElement>>('lienzoResumen');
  private readonly panelContexto = viewChild<ElementRef<HTMLElement>>('panelContexto');
  protected readonly indiceDePanel = computed(() => this.paneles().findIndex(({ value }) => value === this.panel()));
  protected avanzarPanel(delta: number): void {
    const siguiente = this.paneles()[this.indiceDePanel() + delta];
    if (siguiente) this.cambiarPanel(siguiente.value);
  }
  private readonly contexto = viewChild<ElementRef<HTMLElement>>('contexto');
  protected readonly diaActivo = linkedSignal<ReturnType<ReportsFachada['rangoDelReporte']>, string | null>({
    source: this.f.rangoDelReporte,
    computation: () => null,
  });
  protected cambiarPanel(valor: string): void {
    if (!this.paneles().some((opcion) => opcion.value === valor)) return;
    if (valor !== this.panel()) this.detalle.set(null);
    this.panel.set(valor as ReturnType<typeof this.panel>);
    const pista = this.pista()?.nativeElement;
    const boton = pista?.querySelector<HTMLElement>('[data-report-panel="' + valor + '"]');
    if (pista && boton && this.tableta()) {
      const visible = pista.getBoundingClientRect();
      const destino = boton.getBoundingClientRect();
      if (destino.left < visible.left) pista.scrollLeft -= visible.left - destino.left;
      else if (destino.right > visible.right) pista.scrollLeft += destino.right - visible.right;
    } else {
      boton?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    this.revelarContexto(valor !== 'resumen');
  }
  protected abrirDetalle(seleccion: SeleccionDeResumen): void {
    if (!this.f.can(this.f.P.movimientos.ver)) return;
    this.detalle.set(seleccion);
    this.revelarContexto(true);
  }

  private revelarContexto(mostrar: boolean): void {
    if (!this.apilarEnTableta()) {
      const contexto = this.contexto()?.nativeElement;
      if (contexto) contexto.scrollTop = 0;
      return;
    }
    afterNextRender(
      () => {
        const lienzo = this.lienzoResumen()?.nativeElement;
        const panel = this.panelContexto()?.nativeElement;
        if (!lienzo || !panel) return;
        lienzo.scrollTop = mostrar
          ? lienzo.scrollTop + panel.getBoundingClientRect().top - lienzo.getBoundingClientRect().top
          : 0;
      },
      { injector: this.injector },
    );
  }

  protected cerrarDetalle(): void {
    this.detalle.set(null);
  }
  protected cambiarGrafica(valor: string): void {
    if (valor === 'ingresos' || valor === 'tendencia') this.graficaPedida.set(valor);
  }
  protected readonly modosComparacion = computed(() => [
    { value: 'ninguna', label: this.i18n.t('reports.comparison.none') },
    { value: 'anterior', label: this.i18n.t('reports.comparison.previous') },
    { value: 'anioAnterior', label: this.i18n.t('reports.comparison.lastYear') },
    { value: 'personalizado', label: this.i18n.t('reports.compare.custom') },
  ]);

  private mesDelControl(evento: Event): string | null {
    const valor = (evento.target as HTMLInputElement).value;
    return !valor || (esMesDeReporte(valor) && valor <= this.f.hoy().slice(0, 7)) ? valor : null;
  }

  protected elegirMesBase(evento: Event): void {
    const mes = this.mesDelControl(evento);
    if (mes) this.f.mesPedido.set(mes === this.f.hoy().slice(0, 7) ? 'actual' : mes);
  }

  protected elegirReferencia(evento: Event, adicional = false): void {
    const mes = this.mesDelControl(evento);
    if (mes === null) return;
    if (adicional) {
      this.f.mesReferenciaAdicional.set(mes);
    } else {
      this.f.mesReferencia.set(mes);
      this.f.comparacionModo.set(mes ? 'personalizado' : 'ninguna');
    }
  }

  protected intercambiarPeriodos(): void {
    const referencia = this.f.rangoComparativo()?.end.slice(0, 7);
    if (!referencia) return;
    const base = this.f.mesDeCorte();
    this.f.mesReferencia.set(base);
    if (this.f.mesReferenciaAdicional() === referencia) this.f.mesReferenciaAdicional.set('');
    this.f.comparacionModo.set('personalizado');
    this.f.mesPedido.set(referencia === this.f.hoy().slice(0, 7) ? 'actual' : referencia);
  }

  protected cambiarComparacion(valor: string): void {
    if (valor === 'ninguna' || valor === 'anterior' || valor === 'anioAnterior' || valor === 'personalizado') {
      this.f.comparacionModo.set(valor);
      if (valor !== 'ninguna') this.cambiarPanel('comparacion');
    }
  }

  protected verDia(dia: string): void {
    if (this.f.can(this.f.P.movimientos.ver)) this.diaActivo.set(dia);
  }
}
