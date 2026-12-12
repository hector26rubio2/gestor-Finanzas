import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { type ClaveDeReporte, ReportsFachada } from '../reports-fachada';
import { IndicadoresDeReportesComponent } from '../partes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { RangoDeReportesComponent } from '../partes/rango-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';

@Component({
  selector: 'app-reports-movil',
  imports: [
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
        @for (clave of principales(); track clave) {
          <fin-reporte [clave]="clave" [altura]="200" [plano]="true" />
        }
        <fin-indicadores-de-reportes [columnas]="2" />
        @if (otros().length) {
          <section class="grid gap-2" data-slot="mas-reportes">
            <h2 class="text-base font-bold">{{ i18n.t('reports.sections.summary') }}</h2>
            <ul class="grid gap-2">
              @for (clave of otros(); track clave) {
                <li class="grid gap-2">
                  <button
                    type="button"
                    class="flex min-h-12 w-full items-center gap-3 rounded-card bg-card px-4 text-left text-sm font-semibold shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    [attr.aria-expanded]="abierto(clave)"
                    (click)="alternar(clave)"
                  >
                    <span class="min-w-0 flex-1 truncate">{{ titulo(clave) }}</span>
                    <fin-icon [name]="abierto(clave) ? 'chevronUp' : 'chevronDown'" class="text-muted-foreground" />
                  </button>
                  @if (abierto(clave)) {
                    <fin-reporte [clave]="clave" [altura]="200" [plano]="true" />
                  }
                </li>
              }
            </ul>
          </section>
        }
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
  private readonly abiertos = signal<readonly ClaveDeReporte[]>([]);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.f.can(this.f.P.reportes.exportar)
        ? { icono: 'download', etiqueta: this.i18n.t('reports.exportReport'), ejecutar: () => this.f.exportReport() }
        : null,
    );
  }

  protected principales(): readonly ClaveDeReporte[] {
    return this.f.reportesVisibles().slice(0, 1);
  }

  protected otros(): readonly ClaveDeReporte[] {
    return this.f.reportesVisibles().slice(1);
  }

  protected titulo(clave: ClaveDeReporte): string {
    const indice = this.f.reportesVisibles().indexOf(clave);
    return this.f.etiquetasDeReportes()[indice];
  }

  protected abierto(clave: ClaveDeReporte): boolean {
    return this.abiertos().includes(clave);
  }

  protected alternar(clave: ClaveDeReporte): void {
    this.abiertos.update((lista) => (lista.includes(clave) ? lista.filter((c) => c !== clave) : [...lista, clave]));
  }
}
