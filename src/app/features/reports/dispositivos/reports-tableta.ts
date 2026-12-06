import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { IconComponent } from '@ui/icon';
import { SegmentedComponent } from '@ui/segmented';
import { SkeletonComponent } from '@ui/skeleton';
import { ReportsFachada } from '../reports-fachada';
import { DetalleDeReportesComponent } from '../partes/detalle-de-reportes';
import { IndicadoresDeReportesComponent } from '../partes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';

@Component({
  selector: 'app-reports-tableta',
  imports: [
    HlmButton,
    CarruselPaginasComponent,
    PaginaDirective,
    IconComponent,
    SegmentedComponent,
    SkeletonComponent,
    DetalleDeReportesComponent,
    IndicadoresDeReportesComponent,
    PestanasDeReportesComponent,
    ReporteComponent,
    SeccionExploradorComponent,
  ],
  template: `
    <fin-pestanas-de-reportes />
    @if (f.seccion() === 'summary') {
      <div class="flex flex-wrap items-center justify-between gap-3" data-tour="reportes-periodo" data-slot="rango">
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
            class="min-h-11 rounded-full border-primary px-5 text-primary"
            data-slot="exportar"
            (click)="f.exportReport()"
          >
            <fin-icon name="download" /> {{ i18n.t('reports.exportReport') }}
          </button>
        }
      </div>
      @if (f.cargando() && !f.reportMovements().length) {
        <fin-skeleton tipo="kpi" [filas]="4" />
        <fin-skeleton tipo="grafica" />
      } @else {
        <fin-indicadores-de-reportes [columnas]="4" />
        <fin-carrusel-paginas
          [ariaLabel]="i18n.t('reports.sections.summary')"
          [etiquetas]="f.etiquetasDeReportes()"
          [porVista]="2"
        >
          @for (clave of f.reportesVisibles(); track clave) {
            <section finPagina>
              <fin-reporte [clave]="clave" [altura]="240" />
            </section>
          }
        </fin-carrusel-paginas>
        <fin-detalle-de-reportes />
      }
    } @else {
      <fin-seccion-explorador />
    }
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'reportes-tableta' },
})
export class ReportsTabletaComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
