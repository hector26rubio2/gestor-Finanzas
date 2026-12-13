import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { Pantalla } from '@ui/pantalla';
import { SkeletonComponent } from '@ui/skeleton';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { ReportsFachada } from '../reports-fachada';
import { DetalleDeReportesComponent } from '../partes/detalle-de-reportes';
import { IndicadoresDeReportesComponent } from '../partes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { RangoDeReportesComponent } from '../partes/rango-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';

@Component({
  selector: 'app-reports-tableta',
  imports: [
    SkeletonComponent,
    TarjetaDestacadaComponent,
    DetalleDeReportesComponent,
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
        <div
          class="grid min-w-0 items-stretch gap-4"
          [class]="horizontal() ? '[grid-template-columns:minmax(0,5fr)_minmax(0,6fr)]' : 'grid-cols-1'"
        >
          <fin-tarjeta-destacada
            class="flex flex-col justify-center"
            data-slot="flujo-neto"
            [etiqueta]="i18n.t('reports.kpi.net.label')"
            [cifra]="f.store.money(f.reportNet())"
            [(oculto)]="cifrasOcultas"
          >
            <p class="mt-2 text-xs text-white/80">{{ i18n.t('reports.kpi.net.hint') }}</p>
          </fin-tarjeta-destacada>
          <fin-indicadores-de-reportes
            class="[&_.truncate]:line-clamp-2 [&_.truncate]:break-words [&_.truncate]:whitespace-normal"
            [columnas]="3"
            [sinFlujoNeto]="true"
          />
        </div>
        <div class="grid min-w-0 items-stretch gap-4" [class]="horizontal() ? 'grid-cols-3' : 'grid-cols-2'">
          @for (clave of f.reportesVisibles(); track clave) {
            <fin-reporte [clave]="clave" [altura]="260" [plano]="true" [movil]="true" />
          }
        </div>
        <fin-detalle-de-reportes class="border-0! shadow-card" />
      }
    } @else {
      <fin-seccion-explorador />
    }
  `,
  host: { class: 'grid min-w-0 gap-5 pb-4', 'data-slot': 'reportes-tableta' },
})
export class ReportsTabletaComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly pantalla = inject(Pantalla);
  protected readonly horizontal = computed(() => this.pantalla.tamano() === 'amplio');
  protected readonly cifrasOcultas = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.f.can(this.f.P.reportes.exportar)
        ? { icono: 'download', etiqueta: this.i18n.t('reports.exportReport'), ejecutar: () => this.f.exportReport() }
        : null,
    );
  }
}
