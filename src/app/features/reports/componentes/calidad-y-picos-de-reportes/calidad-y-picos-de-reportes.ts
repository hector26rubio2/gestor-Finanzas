import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { I18nService } from '@core/i18n';
import { AppStore } from '@core/state';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { calendarioDeGasto, calidadYGasto, mesesDelCalendario } from '../../dominio/calidad-y-picos-de-reportes';
import { ReportsFachada } from '../../reports.fachada';

@Component({
  selector: 'fin-calidad-y-picos-de-reportes',
  imports: [HlmTooltip, HlmButton],
  host: { class: 'block min-w-0', 'data-slot': 'calidad-y-picos-de-reportes' },
  template: `
    @if (permitido()) {
      <div class="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-2">
        @if (puedeVerGastos()) {
          <section class="min-w-0 rounded-2xl border border-border bg-card p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-base font-semibold">{{ i18n.t('reports.quality.calendar') }}</h2>
              @if (meses().length) {
                <div class="flex items-center gap-2">
                  <button
                    hlmBtn
                    size="sm"
                    variant="outline"
                    type="button"
                    [disabled]="indice() <= 0"
                    (click)="indice.update((i) => i - 1)"
                  >
                    {{ i18n.t('reports.trace.previous') }}
                  </button>
                  <span class="min-w-24 text-center text-sm tabular-nums" aria-live="polite">{{ nombreMes() }}</span>
                  <button
                    hlmBtn
                    size="sm"
                    variant="outline"
                    type="button"
                    [disabled]="indice() >= meses().length - 1"
                    (click)="indice.update((i) => i + 1)"
                  >
                    {{ i18n.t('reports.trace.next') }}
                  </button>
                </div>
              }
            </div>
            @if (f.cargando()) {
              <p class="mt-2 text-sm text-muted-foreground" role="status">{{ i18n.t('reports.quality.loading') }}</p>
            } @else if (f.errorDeCarga()) {
              <p class="mt-2 text-sm text-muted-foreground" role="status">{{ i18n.t('reports.loadError') }}</p>
            } @else {
              @if (celdas().length) {
                <div class="mt-3 grid grid-cols-7 gap-1" data-slot="calendario-de-picos">
                  @for (dia of nombresDias(); track $index) {
                    <span
                      class="min-w-0 truncate px-1 text-center text-xs font-medium text-muted-foreground"
                      [hlmTooltip]="dia"
                      tabindex="0"
                      >{{ dia }}</span
                    >
                  }
                  @for (celda of celdas(); track $index) {
                    @if (celda?.dentroDelPeriodo && celda; as dia) {
                      <button
                        hlmBtn
                        type="button"
                        variant="ghost"
                        size="sm"
                        class="grid h-auto min-h-11 min-w-0 cursor-pointer place-content-center rounded-md px-1 text-center"
                        [class.bg-muted]="!dia.datos?.pico"
                        [class.bg-accent]="dia.datos?.pico"
                        [class.ring-2]="diaActivo() === dia.fecha"
                        [class.ring-primary]="diaActivo() === dia.fecha"
                        [class.font-semibold]="dia.datos?.pico"
                        [attr.aria-pressed]="diaActivo() === dia.fecha"
                        [attr.data-fecha]="dia.fecha"
                        [attr.aria-label]="
                          dia.numero + ' ' + etiquetaDelDia(dia.fecha, dia.datos?.gasto ?? 0, dia.datos?.pico ?? false)
                        "
                        [hlmTooltip]="etiquetaDelDia(dia.fecha, dia.datos?.gasto ?? 0, dia.datos?.pico ?? false)"
                        (click)="diaElegido.emit(dia.fecha)"
                      >
                        <span class="text-xs tabular-nums"
                          >{{ dia.numero }}
                          @if (dia.datos?.pico) {
                            <span aria-hidden="true">&#9650;</span>
                          }
                        </span>
                        @if (dia.datos; as datos) {
                          <span class="truncate text-xs leading-tight tabular-nums">{{
                            f.compactMoney(datos.gasto)
                          }}</span>
                        }
                      </button>
                    } @else {
                      <span
                        class="grid min-h-11 place-content-center rounded-md text-xs text-muted-foreground tabular-nums"
                        [class.opacity-40]="!celda?.dentroDelPeriodo"
                        >{{ celda?.numero }}</span
                      >
                    }
                  }
                </div>
              }
              @if (f.parcial()) {
                <p class="mt-3 text-xs font-medium" role="status">{{ i18n.t('reports.quality.partial') }}</p>
              } @else if (!diagnostico().dias.length) {
                <p class="mt-3 text-xs text-muted-foreground">{{ i18n.t('reports.quality.noExpenses') }}</p>
              } @else if (diagnostico().referencia === null) {
                <p class="mt-3 text-xs text-muted-foreground">{{ i18n.t('reports.quality.noBaseline') }}</p>
              } @else {
                <p class="mt-3 text-xs text-muted-foreground">
                  {{ i18n.t('reports.quality.baseline', { amount: f.dinero(diagnostico().referencia ?? 0) }) }}
                </p>
                @if (diagnostico().picoMayor; as pico) {
                  <p class="mt-2 rounded-md bg-accent p-2 text-sm font-medium text-accent-foreground">
                    {{ i18n.t('reports.quality.highest', { date: pico.fecha, amount: f.dinero(pico.gasto) }) }}
                  </p>
                } @else {
                  <p class="mt-2 text-xs text-muted-foreground">{{ i18n.t('reports.quality.noPeaks') }}</p>
                }
              }
            }
          </section>
        }
        <div class="grid min-w-0 content-start gap-2" data-slot="calidad-y-detalle-dia">
          <ng-content />
          <section class="min-w-0 rounded-2xl border border-border bg-card p-4">
            <h2 class="text-base font-semibold">{{ i18n.t('reports.quality.title') }}</h2>
            @if (f.cargando()) {
              <p class="mt-2 text-sm text-muted-foreground" role="status">{{ i18n.t('reports.quality.loading') }}</p>
            } @else if (f.errorDeCarga()) {
              <p class="mt-2 text-sm text-muted-foreground" role="status">{{ i18n.t('reports.loadError') }}</p>
            } @else {
              @if (f.parcial()) {
                <p class="mt-2 rounded-md bg-muted p-2 text-sm font-medium" role="status">
                  {{ i18n.t('reports.quality.partial') }}
                </p>
              } @else if (!diagnostico().movimientosEconomicos) {
                <p class="mt-2 text-sm text-muted-foreground">{{ i18n.t('reports.quality.empty') }}</p>
              }
              @if (diagnostico().movimientosEconomicos) {
                <dl class="mt-2 grid gap-2 text-sm">
                  @if (puedeVerCategorias()) {
                    <div class="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-border py-2">
                      <dt>{{ i18n.t('reports.quality.uncategorized') }}</dt>
                      <dd class="font-semibold tabular-nums">{{ diagnostico().sinClasificar }}</dd>
                    </div>
                  }
                  @if (diagnostico().gruposCoincidentes !== null) {
                    <div class="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-border py-2">
                      <dt>{{ i18n.t('reports.quality.possibleDuplicates') }}</dt>
                      <dd class="font-semibold tabular-nums">{{ diagnostico().gruposCoincidentes }}</dd>
                    </div>
                  }
                </dl>
                @if (diagnostico().gruposCoincidentes !== null) {
                  <p class="mt-2 text-xs text-muted-foreground">{{ i18n.t('reports.quality.duplicatesNote') }}</p>
                }
              }
            }
          </section>
        </div>
      </div>
    }
  `,
})
export class CalidadYPicosDeReportesComponent {
  protected readonly f = inject(ReportsFachada);
  protected readonly i18n = inject(I18nService);
  private readonly store = inject(AppStore);
  readonly diaActivo = input<string | null>(null);
  readonly diaElegido = output<string>();
  protected readonly permitido = computed(() => this.f.can(this.f.P.movimientos.ver));
  protected readonly puedeVerGastos = computed(() => this.f.can(this.f.P.reportes.comparativo.ver));
  protected readonly puedeVerCategorias = computed(() => this.f.can(this.f.P.reportes.categorias.ver));

  protected readonly diagnostico = computed(() =>
    calidadYGasto(
      this.permitido() ? this.f.reportMovements() : [],
      this.f.rangoDelReporte(),
      [this.i18n.t('movements.fallback.noCategory'), 'Sin categoría', 'No category', 'Sem categoria', 'Sans catégorie'],
      !this.f.parcial() && !this.f.errorDeCarga() && !this.f.cargando(),
    ),
  );
  protected readonly meses = computed(() => mesesDelCalendario(this.f.rangoDelReporte()));
  protected readonly indice = linkedSignal({
    source: this.meses,
    computation: (meses) => Math.max(0, meses.length - 1),
  });
  protected readonly mes = computed(() => this.meses()[this.indice()] ?? '');
  protected readonly celdas = computed(() =>
    calendarioDeGasto(this.mes(), this.f.rangoDelReporte(), this.diagnostico().dias),
  );
  protected readonly nombreMes = computed(() =>
    this.mes() ? this.formato({ month: 'long', year: 'numeric' }).format(new Date(this.mes() + '-01T00:00:00Z')) : '',
  );
  protected readonly nombresDias = computed(() => {
    const f = this.formato({ weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i))));
  });

  protected etiquetaDelDia(fecha: string, gasto: number, pico: boolean): string {
    return this.i18n.t(pico ? 'reports.quality.dayPeak' : 'reports.quality.day', {
      date: fecha,
      amount: this.f.dinero(gasto),
    });
  }

  private formato(opciones: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    return new Intl.DateTimeFormat(this.store.preferences().locale, { ...opciones, timeZone: 'UTC' });
  }
}
