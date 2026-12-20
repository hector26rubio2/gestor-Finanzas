import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { SkeletonComponent } from '@ui/skeleton';
import { ErrorDeReporteComponent } from '../../../componentes/error-de-reporte';
import { ReportsFachada } from '../../../reports.fachada';
import { IndicadoresDeReportesComponent } from '../../../componentes/indicadores-de-reportes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../../../componentes/pestanas-de-reportes/pestanas-de-reportes';
import { ReporteComponent } from '../../../componentes/reporte/reporte';
import { CreadorDeInformeComponent } from '../../../componentes/creador-de-informe/creador-de-informe';
import { SeccionExploradorComponent } from '../../../componentes/seccion-explorador/seccion-explorador';

@Component({
  selector: 'app-reports-escritorio',
  imports: [
    HlmButton,
    IconComponent,
    SegmentedComponent,
    SkeletonComponent,
    ErrorDeReporteComponent,
    IndicadoresDeReportesComponent,
    PestanasDeReportesComponent,
    ReporteComponent,
    SeccionExploradorComponent,
    CreadorDeInformeComponent,
  ],
  template: `
    <div
      class="flex flex-none flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-border bg-card px-4 py-2"
      data-slot="barra-de-filtros"
    >
      <fin-pestanas-de-reportes />
      @if (f.seccion() === 'summary') {
        <div class="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3" data-tour="reportes-periodo">
          <p class="text-xs text-muted-foreground">{{ i18n.t('reports.traceabilityNote') }}</p>
          <fin-segmented
            [value]="f.reportPeriod()"
            [options]="f.reportPeriodSegments()"
            [ariaLabel]="i18n.t('reports.periodSelectAriaLabel')"
            (valueChange)="f.reportPeriod.set($event)"
          />
          @if (f.can(f.P.reportes.exportar)) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              class="min-h-11 border-primary text-primary"
              data-slot="exportar"
              data-tour="reportes-exportar"
              [disabled]="f.exportacionBloqueada()"
              (click)="f.exportReport()"
            >
              <fin-icon name="download" /> {{ i18n.t('reports.exportButton') }}
            </button>
          }
        </div>
      }
    </div>
    <div
      class="relative min-h-0 flex-1 gap-4"
      [class]="
        f.seccion() === 'builder' && f.puedeCrearInforme()
          ? 'flex flex-col overflow-hidden'
          : 'grid content-start overflow-y-auto'
      "
      data-slot="lienzo-de-reportes"
    >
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
          <fin-indicadores-de-reportes [columnas]="4" />
          <div class="grid items-start gap-4 grid-cols-2" data-slot="rejilla-de-reportes">
            @for (clave of f.reportesVisibles(); track clave) {
              <fin-reporte
                [clave]="clave"
                [altura]="240"
                [conTabla]="true"
                [class.col-span-2]="clave === 'tendencia' || clave === 'hallazgos'"
              />
            }
          </div>
        }
      } @else if (f.seccion() === 'builder' && f.puedeCrearInforme()) {
        <fin-creador-de-informe data-slot="seccion-crear-informe" class="block min-h-0 min-w-0 flex-1 overflow-auto" />
      } @else {
        <fin-seccion-explorador />
      }
    </div>
  `,
  host: { class: 'flex h-full min-h-0 min-w-0 flex-col gap-4', 'data-slot': 'reportes-escritorio' },
})
export class ReportsEscritorioComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
