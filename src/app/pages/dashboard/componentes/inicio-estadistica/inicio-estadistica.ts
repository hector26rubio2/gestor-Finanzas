import { CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { ESTADISTICA_BASE } from '../../dominio/estadistica-layout';
import { FlowItemComponent } from '../../layout/flow-item/flow-item';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AppStore, esGasto, montoDeGasto } from '@core/state';
import { construirVisual, crearEntorno } from '@shared/graficas';
import { cuartilesHistoricos } from '@shared/graficas/constructores/banda-historica';
import { HlmButton } from '@spartan-ng/helm/button';
import { ChartCardComponent, ChartThemeService } from '@ui/chart';
import { DashboardFachada } from '../../dashboard.fachada';
import { ComparacionEstadisticaComponent } from './comparacion-estadistica';
import { CajaEstadisticaComponent } from './caja-estadistica';

@Component({
  selector: 'fin-inicio-estadistica',
  imports: [
    ChartCardComponent,
    HlmButton,
    CajaEstadisticaComponent,
    ComparacionEstadisticaComponent,
    CdkDropList,
    FlowItemComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', 'data-slot': 'inicio-estadistica' },
  styles: `
    .estadistica-fluida {
      grid-auto-rows: auto;
    }
    .estadistica-fluida > fin-flow-item {
      grid-row: auto;
    }
    .estadistica-par-tableta > fin-flow-item.estadistica-par {
      grid-column: span 6;
    }
  `,
  template: `
    @if (f.puedeVerEstadistica()) {
      <div
        class="sticky top-0 z-10 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2"
        data-slot="estadistica-acciones"
      >
        <div class="flex flex-wrap gap-2">
          @if (f.puedeCrearWidgetVisible()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              data-slot="estadistica-agregar-grafica"
              (click)="f.abrirCreadorDeWidget()"
            >
              {{ f.i18n.t('dashboard.actions.createWidget') }}
            </button>
          }
          @if (f.puedeOrdenarEstadistica()) {
            <button
              hlmBtn
              variant="outline"
              type="button"
              [attr.aria-expanded]="ordenando()"
              (click)="ordenando.update((v) => !v)"
            >
              {{ f.i18n.t('dashboard.actions.customize') }}
            </button>
          }
        </div>
      </div>
      <section class="grid min-w-0 gap-4" aria-labelledby="estadistica-historica">
        <div>
          <h2 id="estadistica-historica" class="text-base font-semibold">{{ t('observed') }}</h2>
          <p class="mt-1 text-sm text-muted-foreground">{{ t('observedHint') }}</p>
        </div>
        @if (f.datos.cargandoPeriodo() || f.periodoParcial()) {
          <p role="status" class="rounded-lg border border-border bg-card p-3">
            {{ t(f.datos.cargandoPeriodo() ? 'loading' : 'partial') }}
          </p>
        }
      </section>
      <div
        data-slot="estadistica-coleccion"
        [class.estadistica-fluida]="lecturaFluida()"
        [class.estadistica-par-tableta]="parAlineado()"
        cdkDropList
        cdkDropListOrientation="mixed"
        [cdkDropListDisabled]="!editando()"
        (cdkDropListDropped)="soltar($event)"
        class="mt-3 grid min-w-0 grid-cols-12 auto-rows-[10px] gap-x-5 max-[599.98px]:auto-rows-auto"
      >
        @for (item of paneles(); track item.id; let i = $index) {
          <fin-flow-item
            [item]="item"
            [editable]="editando()"
            [espacioVertical]="10"
            [class.estadistica-par]="esParAlineado(item.id)"
            class="max-[599.98px]:!h-auto"
            (resized)="editando() && f.layout.resizeWidget(item.id, $event)"
            (moved)="mover(i, $event)"
          >
            <div
              class="min-h-0 min-w-0 rounded-lg"
              [class]="esParAlineado(item.id) ? 'grid h-full' : lecturaFluida() ? '' : 'h-full overflow-auto'"
            >
              @switch (item.id) {
                @case ('estadistica:banda') {
                  <fin-chart-card
                    [title]="f.i18n.t('charts.type.historicalBand')"
                    [description]="t('bandHint')"
                    [option]="banda()"
                    [height]="altoDeGrafica(esParAlineado(item.id) ? 320 : item.height)"
                    [hasData]="periodoListo() && bandaConDatos()"
                    [empty]="f.i18n.t('charts.historicalBand.empty')"
                  />
                }
                @case ('estadistica:tendencia') {
                  <fin-chart-card
                    [title]="t('trend')"
                    [description]="t('trendHint')"
                    [option]="tendencia()"
                    [height]="esParAlineado(item.id) ? 'fill' : altoDeGrafica(item.height)"
                    [hasData]="periodoListo() && gastos().length > 0"
                    [empty]="t('noHistory')"
                  />
                }
                @case ('estadistica:campana') {
                  <fin-chart-card
                    data-slot="estadistica-campana"
                    [title]="f.i18n.t('charts.variant.normalFit')"
                    [description]="f.i18n.t('charts.historicalDistribution.theory')"
                    [option]="campana()"
                    [height]="altoDeGrafica(item.height)"
                    [hasData]="periodoListo() && gastos().length > 0"
                    [empty]="f.i18n.t('charts.historicalDistribution.empty')"
                  />
                }
                @case ('estadistica:caja') {
                  <fin-caja-estadistica />
                }
                @case ('estadistica:comparacion') {
                  <fin-comparacion-estadistica [flujoNatural]="lecturaFluida()" (expandido)="comparando.set($event)" />
                }
                @default {
                  @if (widget(item.id); as widget) {
                    <fin-chart-card
                      [title]="widget.title"
                      [option]="f.opcionDeWidget(widget)"
                      [height]="altoDeGrafica(item.height)"
                      [hasData]="periodoListo() && f.movements().length > 0"
                      [empty]="t('noHistory')"
                    />
                  }
                }
              }
            </div>
          </fin-flow-item>
        }
      </div>
    }
  `,
})
export class InicioEstadisticaComponent {
  protected readonly f = inject(DashboardFachada);
  protected readonly ordenando = signal(false);
  protected readonly comparando = signal(false);
  readonly flujoNatural = input(false);
  readonly alinearParEnTableta = input(false);
  protected readonly lecturaFluida = computed(() => this.flujoNatural() && !this.editando());
  protected readonly editando = computed(() => this.ordenando() && this.f.puedeOrdenarEstadistica());
  protected readonly parAlineado = computed(() => {
    if (!this.alinearParEnTableta() || !this.lecturaFluida()) return false;
    const paneles = this.paneles();
    return (
      paneles.some((panel) => panel.id === 'estadistica:banda') &&
      paneles.some((panel) => panel.id === 'estadistica:tendencia')
    );
  });
  protected esParAlineado(id: string): boolean {
    return this.parAlineado() && (id === 'estadistica:banda' || id === 'estadistica:tendencia');
  }
  protected readonly periodoListo = computed(() => !this.f.datos.cargandoPeriodo() && !this.f.periodoParcial());
  private readonly widgetsPorId = computed(() => new Map(this.f.widgetsDeEstadistica().map((w) => [w.id, w])));
  protected readonly widget = (id: string) => this.widgetsPorId().get(id);
  protected readonly paneles = computed(() => {
    const disponeDistribucion = this.f.permite(this.f.P.graficas.familias.distribuciones);
    const disponeLinea = this.f.permite(this.f.P.graficas.familias.lineas);
    const ids = new Set<string>(this.widgetsPorId().keys());
    for (const panel of ESTADISTICA_BASE) {
      if (panel.id === 'estadistica:banda' || panel.id === 'estadistica:campana') {
        if (disponeDistribucion) ids.add(panel.id);
      } else if (
        disponeLinea &&
        (panel.id !== 'estadistica:comparacion' || this.f.permite(this.f.P.planificacion.ver))
      ) {
        ids.add(panel.id);
      }
    }
    return this.f.layout
      .widgetFlow()
      .filter((item) => ids.has(item.id))
      .map((item) =>
        item.id === 'estadistica:comparacion' && !this.comparando() && !this.editando()
          ? { ...item, height: 100 }
          : item,
      );
  });
  protected altoDeGrafica(alto: number) {
    return Math.max(100, alto - 65);
  }
  protected soltar(evento: CdkDragDrop<unknown>): void {
    if (!this.editando()) return;
    this.f.layout.reordenarWidgetsVisibles(
      this.paneles().map((p) => p.id),
      evento.previousIndex,
      evento.currentIndex,
    );
  }
  protected mover(indice: number, delta: number): void {
    if (!this.editando()) return;
    const paneles = this.paneles();
    const destino = paneles[indice + delta];
    if (destino) this.f.layout.intercambiarWidgets(paneles[indice].id, destino.id);
  }
  private readonly store = inject(AppStore);
  private readonly tema = inject(ChartThemeService);
  protected readonly gastos = computed(() =>
    this.f.puedeVerEstadistica()
      ? this.f.movements().filter((m) => m.status === 'confirmed' && esGasto(m) && Number.isFinite(montoDeGasto(m)))
      : [],
  );
  private readonly entorno = computed(() => {
    const { start, end } = this.f.range();
    const granularidad = this.f.scale() === 'year' ? 'month' : this.f.scale() === 'month' ? 'week' : 'day';
    return crearEntorno(this.store, this.f.i18n, this.tema.palette(), granularidad, this.t('observed'), {
      desde: start,
      hasta: end,
    });
  });
  private readonly serieDeCompras = computed(() => ({
    config: { tipo: 'historicalBand' as const },
    movs: this.gastos(),
    entorno: this.entorno(),
  }));
  protected readonly banda = computed(() => construirVisual(this.serieDeCompras()));
  protected readonly campana = computed(() =>
    construirVisual({
      config: { tipo: 'historicalDistribution', variant: 'normalFit' },
      movs: this.gastos(),
      entorno: this.entorno(),
    }),
  );
  protected readonly bandaConDatos = computed(() =>
    cuartilesHistoricos(this.serieDeCompras()).some((d) => d.cuartiles),
  );
  protected readonly tendencia = computed(() =>
    construirVisual({
      config: { tipo: 'line', dimension: 'date', measure: 'expense', variant: 'trend' },
      movs: this.gastos(),
      entorno: this.entorno(),
    }),
  );

  protected t(clave: string, params?: Record<string, string | number>): string {
    return this.f.i18n.t('dashboard.stats.' + clave, params);
  }
}
