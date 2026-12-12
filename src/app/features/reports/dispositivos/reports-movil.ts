import { Component, inject, signal } from '@angular/core';
import { I18nService } from '@core/i18n';
import { ponerAccionDeCabecera } from '@shared/header-actions.service';
import { type IconName, IconComponent } from '@ui/icon';
import { SkeletonComponent } from '@ui/skeleton';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from '@ui/tarjeta-destacada';
import type { TonoDeMuestra } from '../muestras-de-secciones';
import { type ClaveDeReporte, ReportsFachada } from '../reports-fachada';
import { PestanasDeReportesComponent } from '../partes/pestanas-de-reportes';
import { RangoDeReportesComponent } from '../partes/rango-de-reportes';
import { ReporteComponent } from '../partes/reporte';
import { SeccionExploradorComponent } from '../partes/seccion-explorador';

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
    TarjetaDestacadaComponent,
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
        <fin-tarjeta-destacada
          class="flex flex-col justify-center"
          data-slot="flujo-neto"
          data-tour="reportes-kpis"
          [etiqueta]="i18n.t('reports.kpi.net.label')"
          [cifra]="f.store.money(f.reportNet())"
          [(oculto)]="cifrasOcultas"
        >
          <dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs [&>div]:min-w-0" data-slot="cifras-del-periodo">
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.kpi.savingsRate.label') }}</dt>
              <dd class="truncate text-sm font-bold tabular-nums">{{ visible(f.reportSavingsRate()) }}</dd>
            </div>
            <div>
              <dt class="text-white/75">{{ i18n.t('reports.kpi.averageExpense.label') }}</dt>
              <dd class="truncate text-sm font-bold tabular-nums">
                {{ visible(f.store.money(f.reportAverageExpense())) }}
              </dd>
            </div>
            <div class="col-span-2">
              <dt class="text-white/75">{{ i18n.t('reports.kpi.topCategory.label') }}</dt>
              <dd class="truncate text-sm font-bold tabular-nums">
                {{ visible(f.topCategory().name + ' · ' + f.store.money(f.topCategory().value)) }}
              </dd>
            </div>
          </dl>
        </fin-tarjeta-destacada>
        @for (clave of principales(); track clave) {
          <fin-reporte [clave]="clave" [altura]="200" [plano]="true" [movil]="true" />
        }
        @if (otros().length) {
          <section class="grid gap-2" data-slot="mas-reportes">
            <h2 class="text-base font-bold">{{ i18n.t('reports.sections.summary') }}</h2>
            <ul class="grid gap-2">
              @for (clave of otros(); track clave) {
                <li class="grid gap-2">
                  <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 rounded-card bg-card px-4 text-left text-sm font-semibold shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    [attr.aria-expanded]="abierto(clave)"
                    (click)="alternar(clave)"
                  >
                    <span
                      class="grid size-9 shrink-0 place-items-center rounded-full"
                      [class]="pastilla(muestra(clave).tono)"
                      aria-hidden="true"
                    >
                      <fin-icon [name]="icono(clave)" class="[--icon-size:18px]" />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate">{{ titulo(clave) }}</span>
                      <span
                        class="block truncate text-xs font-medium text-muted-foreground tabular-nums"
                        data-slot="muestra"
                        >{{ muestra(clave).texto }}</span
                      >
                    </span>
                    <fin-icon [name]="abierto(clave) ? 'chevronUp' : 'chevronDown'" class="text-muted-foreground" />
                  </button>
                  @if (abierto(clave)) {
                    <fin-reporte [clave]="clave" [altura]="200" [plano]="true" [movil]="true" />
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
  protected readonly cifrasOcultas = signal(false);

  constructor() {
    ponerAccionDeCabecera(() =>
      this.f.can(this.f.P.reportes.exportar)
        ? { icono: 'download', etiqueta: this.i18n.t('reports.exportReport'), ejecutar: () => this.f.exportReport() }
        : null,
    );
  }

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
