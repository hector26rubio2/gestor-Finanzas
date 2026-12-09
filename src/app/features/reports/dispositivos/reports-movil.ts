import { Component, inject } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { CarruselPaginasComponent, PaginaDirective } from '@ui/carrusel-paginas';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { ReportsFachada } from '../reports-fachada';
import { IndicadoresDeReportesComponent } from '../partes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { RangoDeReportesComponent } from '../partes/rango-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';

@Component({
  selector: 'app-reports-movil',
  imports: [
    HlmButton,
    CarruselPaginasComponent,
    PaginaDirective,
    IconComponent,
    SkeletonComponent,
    IndicadoresDeReportesComponent,
    PestanasDeReportesComponent,
    RangoDeReportesComponent,
    ReporteComponent,
    SeccionExploradorComponent,
  ],
  template: `
    <fin-pestanas-de-reportes />
    @if (f.seccion() === 'summary') {
      <fin-rango-de-reportes />
      @if (f.cargando() && !f.reportMovements().length) {
        <fin-skeleton tipo="kpi" [filas]="4" />
        <fin-skeleton tipo="grafica" />
      } @else {
        <fin-carrusel-paginas [ariaLabel]="i18n.t('reports.sections.summary')" [etiquetas]="f.etiquetasDeReportes()">
          @for (clave of f.reportesVisibles(); track clave) {
            <section finPagina>
              <fin-reporte [clave]="clave" [altura]="220" />
            </section>
          }
        </fin-carrusel-paginas>
        <fin-indicadores-de-reportes [columnas]="2" />
      }
      @if (f.can(f.P.reportes.exportar)) {
        <button
          hlmBtn
          variant="outline"
          type="button"
          class="min-h-12 w-full rounded-2xl border-primary text-primary"
          data-slot="exportar"
          (click)="f.exportReport()"
        >
          <fin-icon name="download" /> {{ i18n.t('reports.exportReport') }}
        </button>
      }
    } @else {
      <fin-seccion-explorador />
    }
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'reportes-movil' },
})
export class ReportsMovilComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
}
