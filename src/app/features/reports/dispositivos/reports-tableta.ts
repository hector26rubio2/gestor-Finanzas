import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { I18nService } from '@core/i18n';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { IconComponent } from '@ui/icon';
import { Pantalla } from '@ui/pantalla';
import { SkeletonComponent } from '@ui/skeleton';
import { TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import { ReportsFachada } from '../reports-fachada';
import { DetalleDeReportesComponent } from '../partes/detalle-de-reportes';
import { IndicadoresDeReportesComponent } from '../partes/indicadores-de-reportes';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';
import { ReportesTabletaFiltrosComponent } from './tableta/reportes-tableta-filtros';

@Component({
  selector: 'app-reports-tableta',
  imports: [
    HlmButton,
    HlmPopoverImports,
    IconComponent,
    NgTemplateOutlet,
    SkeletonComponent,
    TarjetaDestacadaComponent,
    DetalleDeReportesComponent,
    IndicadoresDeReportesComponent,
    PestanasDeReportesComponent,
    ReporteComponent,
    ReportesTabletaFiltrosComponent,
    SeccionExploradorComponent,
  ],
  template: `
    <div class="flex flex-wrap items-center gap-3" data-slot="barra-de-reportes">
      <fin-pestanas-de-reportes class="min-w-0 flex-1" />
      @if (f.seccion() === 'summary' && !horizontal()) {
        <hlm-popover align="end">
          <button
            hlmPopoverTrigger
            hlmBtn
            variant="outline"
            type="button"
            data-slot="abrir-filtros"
            class="h-11 shrink-0 gap-2 rounded-lg px-4"
            aria-haspopup="dialog"
          >
            <fin-icon name="filter" /><span>{{ i18n.t('movements.filters.title') }}</span>
          </button>
          <div
            *hlmPopoverPortal="let ctx"
            hlmPopoverContent
            class="max-h-[min(36rem,calc(100dvh-8rem))] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto p-3"
            [attr.aria-label]="i18n.t('movements.filters.title')"
          >
            <app-reportes-tableta-filtros />
          </div>
        </hlm-popover>
      }
    </div>
    @if (f.seccion() === 'summary') {
      <div
        class="grid min-w-0 items-start gap-5"
        [class]="
          horizontal() ? 'grid-cols-[15rem_minmax(0,1fr)] min-[1180px]:grid-cols-[17rem_minmax(0,1fr)]' : 'grid-cols-1'
        "
        [attr.data-orientacion]="orientacion()"
      >
        @if (horizontal()) {
          <aside
            class="sticky top-4 min-w-0 rounded-card bg-card p-3 shadow-card"
            data-slot="filtros-laterales"
            [attr.aria-label]="i18n.t('movements.filters.title')"
          >
            <app-reportes-tableta-filtros />
          </aside>
        }
        <div class="grid min-w-0 content-start gap-5" data-slot="lienzo-de-reportes">
          @if (f.cargando() && !f.reportMovements().length) {
            <fin-skeleton tipo="kpi" [filas]="4" />
            <fin-skeleton tipo="grafica" />
          } @else {
            <div class="grid min-w-0 grid-cols-1 items-stretch gap-4">
              <fin-tarjeta-destacada
                class="flex flex-col justify-center"
                data-slot="flujo-neto"
                [etiqueta]="i18n.t('reports.kpi.net.label')"
                [cifra]="f.store.money(f.reportNet())"
                [(oculto)]="cifrasOcultas"
              >
                <p class="mt-2 text-sm text-white/80">{{ i18n.t('reports.kpi.net.hint') }}</p>
              </fin-tarjeta-destacada>
              <fin-indicadores-de-reportes [columnas]="3" [sinFlujoNeto]="true" />
            </div>
            <div
              class="grid min-w-0 items-stretch gap-5"
              [class]="horizontal() ? 'grid-cols-2' : 'grid-cols-1'"
              data-slot="rejilla-de-reportes"
            >
              @for (clave of f.reportesVisibles(); track clave) {
                <fin-reporte
                  [clave]="clave"
                  [altura]="320"
                  [plano]="true"
                  [class.col-span-full]="clave === 'tendencia' || clave === 'hallazgos'"
                />
              }
            </div>
            <fin-detalle-de-reportes class="border-0! shadow-card" />
          }
        </div>
      </div>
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
  protected readonly orientacion = this.pantalla.orientacion;
  protected readonly horizontal = computed(() => this.orientacion() === 'horizontal');
  protected readonly cifrasOcultas = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.f.can(this.f.P.reportes.exportar)
        ? { icono: 'download', etiqueta: this.i18n.t('reports.exportReport'), ejecutar: () => this.f.exportReport() }
        : null,
    );
  }
}
