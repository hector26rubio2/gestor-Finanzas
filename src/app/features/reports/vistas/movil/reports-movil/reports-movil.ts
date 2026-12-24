import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { type IconName, IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { ErrorDeReporteComponent } from '../../../componentes/error-de-reporte';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import type { TonoDeMuestra } from '../../../dominio/muestras-de-secciones';
import { type ClaveDeReporte, ReportsFachada } from '../../../reports.fachada';
import { PestanasDeReportesComponent } from '../../../componentes/pestanas-de-reportes/pestanas-de-reportes';
import { RangoDeReportesComponent } from '../../../componentes/rango-de-reportes/rango-de-reportes';
import { ReporteComponent } from '../../../componentes/reporte/reporte';
import { CreadorDeInformeComponent } from '../../../componentes/creador-de-informe/creador-de-informe';
import { SeccionExploradorComponent } from '../../../componentes/seccion-explorador/seccion-explorador';
import { HojaComponent } from '@ui/hoja';
import { ComparacionDeResumenComponent } from '../../../componentes/detalle-de-reportes/comparacion-de-resumen';
import {
  TrazabilidadDeResumenComponent,
  type SeleccionDeResumen,
} from '../../../componentes/detalle-de-reportes/trazabilidad-de-resumen';
import { LecturaFinancieraDeReportesComponent } from '../../../componentes/lectura-financiera-de-reportes/lectura-financiera-de-reportes';

const ICONO_DE_SECCION: Record<ClaveDeReporte, IconName> = {
  ingresos: 'reports',
  categorias: 'tag',
  tendencia: 'trendUp',
  deuda: 'accounts',
  patrimonio: 'piggyBank',
  hallazgos: 'info',
};

const PASTILLA_DE_TONO: Record<TonoDeMuestra, string> = {
  acento: 'bg-accent text-primary',
  exito: 'bg-success-soft text-success',
  peligro: 'bg-danger-soft text-destructive',
  aviso: 'bg-warning-soft text-warning',
};

@Component({
  selector: 'app-reports-movil',
  imports: [
    IconComponent,
    SkeletonComponent,
    ErrorDeReporteComponent,
    TarjetaDestacadaComponent,
    PestanasDeReportesComponent,
    RangoDeReportesComponent,
    ReporteComponent,
    SeccionExploradorComponent,
    CreadorDeInformeComponent,
    HojaComponent,
    ComparacionDeResumenComponent,
    TrazabilidadDeResumenComponent,
    LecturaFinancieraDeReportesComponent,
  ],
  template: `
    <fin-pestanas-de-reportes />
    @if (f.seccion() === 'summary') {
      <fin-rango-de-reportes />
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
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
          data-slot="flujo-neto"
          data-tour="reportes-kpis"
          [etiqueta]="i18n.t('reports.kpi.net.label')"
          [cifra]="f.conSigno(f.reportNet())"
          [(oculto)]="cifrasOcultas"
        >
          <dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs [&>div]:min-w-0" data-slot="cifras-del-periodo">
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.legend.income') }}</dt>
              <dd class="break-words text-sm font-bold tabular-nums">{{ visible(f.conSigno(f.reportIncome())) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.legend.expense') }}</dt>
              <dd class="break-words text-sm font-bold tabular-nums">{{ visible(f.conSigno(-f.reportExpenses())) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.kpi.savingsRate.label') }}</dt>
              <dd class="break-words text-sm font-bold tabular-nums">{{ visible(f.reportSavingsRate()) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.kpi.averageExpense.label') }}</dt>
              <dd class="break-words text-sm font-bold tabular-nums">
                {{ visible(f.gastoPromedioVisible()) }}
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-white/75">{{ i18n.t('reports.kpi.topCategory.label') }}</dt>
              <dd class="break-words text-sm font-bold tabular-nums">
                {{ visible(f.topCategory().name + ' · ' + f.dinero(f.topCategory().value)) }}
              </dd>
            </div>
          </dl>
        </fin-tarjeta-destacada>
        @if (f.rangoComparativo()) {
          <fin-comparacion-de-resumen (detalleElegido)="abrirDetalle($event)" />
        }
        @if (f.rangoComparativoAdicional()) {
          <fin-comparacion-de-resumen [adicional]="true" (detalleElegido)="abrirDetalle($event)" />
        }
        @for (clave of principales(); track clave) {
          <fin-reporte
            [clave]="clave"
            [altura]="200"
            [plano]="true"
            [movil]="true"
            [trazable]="f.can(f.P.movimientos.ver)"
            (detalleElegido)="abrirDetalle($event)"
          />
        }
        <fin-lectura-financiera-de-reportes [colapsable]="true" [inicioPlegado]="true" />
        @if (otros().length) {
          <section class="grid gap-2" data-slot="mas-reportes">
            <h2 class="text-base font-bold">{{ i18n.t('reports.sections.summary') }}</h2>
            <ul class="grid gap-2">
              @for (clave of otros(); track clave) {
                @let tendenciaAbierta = clave === 'tendencia' && abierto(clave);
                <li class="grid" [class]="tendenciaAbierta ? 'rounded-card bg-card shadow-card' : 'gap-2'">
                  <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 px-4 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    [class]="tendenciaAbierta ? 'rounded-t-card' : 'rounded-card bg-card shadow-card'"
                    [attr.aria-expanded]="abierto(clave)"
                    (click)="alternar(clave)"
                  >
                    @if (!tendenciaAbierta) {
                      <span
                        class="grid size-9 shrink-0 place-items-center rounded-full"
                        [class]="pastilla(muestra(clave).tono)"
                        aria-hidden="true"
                      >
                        <fin-icon [name]="icono(clave)" class="[--icon-size:18px]" />
                      </span>
                    }
                    <span class="min-w-0 flex-1">
                      <span class="block truncate" [class.text-base]="tendenciaAbierta">{{ titulo(clave) }}</span>
                      @if (!tendenciaAbierta) {
                        <span
                          class="block truncate text-xs font-medium text-muted-foreground tabular-nums"
                          data-slot="muestra"
                          >{{ muestra(clave).texto }}</span
                        >
                      }
                    </span>
                    <fin-icon [name]="abierto(clave) ? 'chevronUp' : 'chevronDown'" class="text-muted-foreground" />
                  </button>
                  @if (abierto(clave)) {
                    <fin-reporte
                      [clave]="clave"
                      [altura]="200"
                      [plano]="true"
                      [movil]="true"
                      [tituloEnControl]="tendenciaAbierta"
                      [trazable]="f.can(f.P.movimientos.ver)"
                      (detalleElegido)="abrirDetalle($event)"
                    />
                  }
                </li>
              }
            </ul>
          </section>
        }
      }
    } @else if (f.seccion() === 'builder' && f.puedeCrearInforme()) {
      <fin-creador-de-informe data-slot="seccion-crear-informe" class="block min-w-0" />
    } @else {
      <fin-seccion-explorador />
    }
    <fin-hoja
      [abierta]="detalle() !== null"
      (abiertaChange)="!$event && detalle.set(null)"
      [titulo]="i18n.t('reports.detail.title')"
    >
      @if (detalle(); as seleccion) {
        <fin-trazabilidad-de-resumen [seleccion]="seleccion" (cerrar)="detalle.set(null)" />
      }
    </fin-hoja>
  `,
  host: { class: 'grid min-w-0 gap-4', 'data-slot': 'reportes-movil' },
})
export class ReportsMovilComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly abiertos = signal<readonly ClaveDeReporte[]>([]);
  protected readonly detalle = signal<SeleccionDeResumen | null>(null);
  protected abrirDetalle(s: SeleccionDeResumen): void {
    if (this.f.can(this.f.P.movimientos.ver)) this.detalle.set(s);
  }
  protected readonly cifrasOcultas = this.f.cifrasOcultas;

  protected visible(cifra: string): string {
    return this.cifrasOcultas() ? CIFRA_OCULTA : cifra;
  }

  protected muestra(clave: ClaveDeReporte): { texto: string; tono: TonoDeMuestra } {
    const muestras = this.f.muestras();
    return clave in muestras ? muestras[clave as keyof typeof muestras] : { texto: '', tono: 'acento' };
  }

  protected icono(clave: ClaveDeReporte): IconName {
    return ICONO_DE_SECCION[clave];
  }

  protected pastilla(tono: TonoDeMuestra): string {
    return PASTILLA_DE_TONO[tono];
  }

  protected principales(): readonly ClaveDeReporte[] {
    return this.f.reportesVisibles().slice(0, 2);
  }

  protected otros(): readonly ClaveDeReporte[] {
    return this.f.reportesVisibles().slice(2);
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
