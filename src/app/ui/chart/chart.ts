import { Component, ElementRef, OnDestroy, computed, effect, inject, input, output, signal } from '@angular/core';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { HlmButton } from '@spartan-ng/helm/button';
import { I18nService } from '@core/i18n';
import { ChartTablaComponent } from './chart-tabla';
import { GraficaFantasmaComponent, tipoFantasmaDe } from './grafica-fantasma';
import { ChartThemeService } from './chart-theme';
import { cargarModulos, generacionDeModulos, modulosFaltantes } from './chart-modulos';
import type { ChartOption } from './tabla-alternativa';

echarts.use([CanvasRenderer]);

export type { ChartOption };

@Component({
  selector: 'fin-chart',
  imports: [ChartTablaComponent, GraficaFantasmaComponent, HlmButton],
  host: {
    class: 'relative w-full overflow-hidden',
    '[class.block]': '!tabla() && !(llena() && zoomObjetivo())',
    '[class.flex]': '!!tabla() || !!(llena() && zoomObjetivo())',
    '[class.flex-col]': '!!tabla() || !!(llena() && zoomObjetivo())',
    '[class.h-full]': 'llena()',
    '[class.min-h-40]': 'llena()',
    '[class.flex-1]': 'llena()',
  },
  template: `
    @if (zoomObjetivo(); as objetivo) {
      <div class="flex shrink-0 flex-wrap items-center justify-end gap-x-3 p-1">
        @if (textoDelRango(); as texto) {
          <span class="text-xs tabular-nums text-muted-foreground" data-slot="rango-de-grafica" aria-live="polite">{{
            texto
          }}</span>
        }
        <button
          hlmBtn
          type="button"
          variant="outline"
          size="sm"
          (click)="enfocarFechas(objetivo.desde, objetivo.hasta)"
        >
          {{ i18n.t('planning.goal.zoomMonth') }}
        </button>
      </div>
    }
    @if (tabla() && tablaForzada() === null) {
      <div class="flex justify-end p-1">
        <button hlmBtn type="button" variant="outline" size="sm" (click)="alternarTabla()">
          {{ i18n.t(enTabla() ? 'chart.table.hide' : 'chart.table.show') }}
        </button>
      </div>
    }
    @if (!pintada()) {
      <div class="pointer-events-none absolute inset-0 z-10">
        <fin-grafica-fantasma class="h-full" [tipo]="tipoFantasma()" [alto]="altoFijo() ?? 160" [cargando]="true" />
      </div>
    }
    <div
      class="lienzo w-full"
      role="img"
      [style.min-height.px]="altoFijo()"
      [class.min-h-0]="llena()"
      [class.flex-1]="llena() && !!zoomObjetivo()"
      [class.invisible]="enTabla()"
      [style.position]="enTabla() ? 'absolute' : 'relative'"
      [attr.aria-label]="ariaLabel()"
      (wheel)="zoomEnSelector($event)"
      [style.touch-action]="zoomTemporal() ? 'none' : null"
    ></div>
    @if (enTabla()) {
      <fin-chart-tabla
        [class.flex-1]="llena()"
        [style.max-height.px]="tablaCompacta() ? null : altoFijo()"
        [compacta]="tablaCompacta()"
        [tabla]="tabla()!"
        [titulo]="ariaLabel()"
      />
    }
  `,
})
export class ChartComponent implements OnDestroy {
  readonly i18n = inject(I18nService);
  readonly option = input.required<ChartOption>();
  readonly claveDeVista = input<string>();
  readonly height = input<number | 'fill'>(260);
  readonly llena = computed(() => this.height() === 'fill');
  readonly ariaLabel = input(this.i18n.t('chart.defaultAriaLabel'));
  readonly tablaForzada = input<boolean | null>(null);
  readonly tablaCompacta = input(false);
  readonly pick = output<string>();
  readonly zoomTemporal = input(false);
  readonly zoomObjetivo = input<{ desde: number; hasta: number } | null>(null);
  readonly fechaDestacada = input<number | null>(null);
  private ultimaFechaDestacada: number | null = null;
  readonly fechasVisibles = output<{ desde: number; hasta: number }>();
  protected readonly textoDelRango = signal('');
  protected readonly tabla = computed(() => this.option().tablaAlternativa);
  private readonly tablaPedida = signal(false);
  protected readonly enTabla = computed(() => (this.tablaForzada() ?? this.tablaPedida()) && !!this.tabla());
  protected readonly altoFijo = computed(() => {
    const alto = this.height();
    return alto === 'fill' ? null : alto;
  });

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly tema = inject(ChartThemeService);
  private grafica: echarts.ECharts | null = null;
  private observador: ResizeObserver | null = null;
  private generacionDeLaGrafica = 0;
  private readonly modulosListos = signal(0);
  protected readonly pintada = signal(false);
  protected readonly tipoFantasma = computed(() => tipoFantasmaDe(this.option()));

  private readonly base = computed(() => {
    const p = this.tema.palette();
    return {
      color: [...p.categorical],
      textStyle: { color: p.muted, fontFamily: this.familiaDeFuente() },
      tooltip: {
        // ECharts sigue resolviendo el punto/eje. El contraste y la densidad coinciden
        // con el tooltip Spartan de los elementos HTML de la interfaz.
        backgroundColor: p.text,
        borderWidth: 0,
        borderRadius: 6,
        padding: [6, 12],
        textStyle: { color: p.surface, fontSize: 12 },
        shadowBlur: 0,
        confine: true,
      },
      animationDuration: 520,
      animationEasing: 'cubicOut' as const,
      animationDurationUpdate: 360,
    };
  });

  constructor() {
    effect(() => {
      const option = this.option();
      const base = this.base();
      this.modulosListos();
      const faltan = modulosFaltantes(option as object);
      if (faltan.length) {
        void cargarModulos(faltan)
          .then(() => this.modulosListos.update((valor) => valor + 1))
          .catch((error: unknown) => {
            console.warn(`[fin-chart] no se pudieron cargar módulos de echarts: ${faltan.join(', ')}`, error);
          });
        return;
      }
      const alto = this.height();
      const lienzo = this.host.nativeElement.querySelector('.lienzo') as HTMLElement | null;
      if (!lienzo) return;
      lienzo.style.height = alto === 'fill' ? '100%' : `${alto}px`;
      if (!this.hayLienzo2d()) {
        this.pintada.set(true);
        return;
      }
      if (this.generacionDeLaGrafica !== generacionDeModulos()) this.soltarGrafica();
      this.grafica ??= this.crearGrafica(lienzo);
      this.grafica.resize();
      const reduceMotion =
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const propia = option as { tooltip?: object };
      const ventana = this.zoomTemporal() ? this.ventanaTemporal() : undefined;
      const nuevo = option as { xAxis?: { min?: number; max?: number }; dataZoom?: readonly object[] };
      const conservar = ventana && nuevo.xAxis?.min === ventana.min && nuevo.xAxis?.max === ventana.max;
      const fecha = this.fechaDestacada();
      let start = ventana?.start ?? 0,
        end = ventana?.end ?? 100;
      if (conservar && fecha !== null && fecha !== this.ultimaFechaDestacada && ventana.max > ventana.min) {
        const punto = ((fecha - ventana.min) / (ventana.max - ventana.min)) * 100;
        if (punto < start || punto > end) {
          const ancho = end - start;
          start = Math.max(0, Math.min(100 - ancho, punto - ancho / 2));
          end = start + ancho;
        }
      }
      this.ultimaFechaDestacada = fecha;
      if (!conservar) this.textoDelRango.set('');
      this.grafica.setOption(
        {
          ...base,
          ...(option as object),
          ...(conservar
            ? {
                dataZoom: nuevo.dataZoom?.map((zoom) => ({
                  ...zoom,
                  start,
                  end,
                })),
              }
            : {}),
          tooltip: { ...base.tooltip, ...(propia.tooltip ?? {}) },
          ...(reduceMotion ? { animation: false } : {}),
        },
        true,
      );
      this.pintada.set(true);
    });
  }

  protected zoomEnSelector(evento: WheelEvent): void {
    if (!this.zoomTemporal() || !this.grafica || !evento.deltaY || evento.ctrlKey) return;
    const lienzo = evento.currentTarget as HTMLElement;
    const rect = lienzo.getBoundingClientRect();
    const distancia = rect.bottom - evento.clientY;
    // La rueda dentro de la rejilla ya la maneja el control «inside».
    if (distancia < 4 || distancia > 25) return;
    const v = this.ventanaTemporal();
    if (!v) return;
    evento.preventDefault();
    const ancho = v.end - v.start;
    const nuevo = Math.min(100, ancho * (evento.deltaY < 0 ? 0.82 : 1 / 0.82));
    const x = Math.max(v.start, Math.min(v.end, ((evento.clientX - rect.left) / rect.width) * 100));
    const start = Math.max(0, Math.min(100 - nuevo, x - ((x - v.start) / Math.max(ancho, 0.000001)) * nuevo));
    this.grafica.dispatchAction({ type: 'dataZoom', dataZoomId: 'plan-zoom-inside', start, end: start + nuevo });
  }

  enfocarFechas(desde: number, hasta: number): void {
    const v = this.ventanaTemporal();
    if (!v || !this.grafica || !Number.isFinite(desde) || !Number.isFinite(hasta) || desde > hasta || v.max <= v.min)
      return;
    if (hasta < v.min || desde > v.max) return;
    this.grafica.dispatchAction({
      type: 'dataZoom',
      dataZoomId: 'plan-zoom-inside',
      startValue: Math.max(v.min, desde),
      endValue: Math.min(v.max, hasta),
    });
  }

  ajustarZoomTemporal(accion: 'acercar' | 'alejar' | 'restaurar'): void {
    const v = this.ventanaTemporal();
    if (!v || !this.grafica) return;
    const centro = (v.start + v.end) / 2;
    const ancho = accion === 'restaurar' ? 100 : Math.min(100, (v.end - v.start) * (accion === 'acercar' ? 0.5 : 2));
    const start = Math.min(100 - ancho, Math.max(0, centro - ancho / 2));
    this.grafica.dispatchAction({ type: 'dataZoom', dataZoomId: 'plan-zoom-inside', start, end: start + ancho });
  }

  private ventanaTemporal() {
    const o = this.grafica?.getOption() as
      | {
          xAxis?: { min: number; max: number }[];
          dataZoom?: { id: string; start: number; end: number }[];
        }
      | undefined;
    const eje = o?.xAxis?.[0];
    const zoom = o?.dataZoom?.find((d) => d.id === 'plan-zoom-inside');
    return eje && zoom && Number.isFinite(eje.min) && Number.isFinite(eje.max) ? { ...eje, ...zoom } : undefined;
  }

  capturarPng(): { png: string; ancho: number; alto: number } | null {
    if (!this.grafica || this.grafica.isDisposed()) return null;
    const ancho = this.grafica.getWidth();
    const alto = this.grafica.getHeight();
    if (!ancho || !alto) return null;
    const png = this.grafica.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: this.tema.palette().surface,
    });
    return { png, ancho: ancho * 2, alto: alto * 2 };
  }

  descargar(nombre: string): void {
    const captura = this.capturarPng();
    if (!captura) return;
    const enlace = document.createElement('a');
    enlace.href = captura.png;
    enlace.download = `${nombre}.png`;
    enlace.click();
  }
  protected alternarTabla(): void {
    this.tablaPedida.update((pedida) => !pedida);
  }

  private familiaDeFuente(): string {
    const familia = getComputedStyle(this.host.nativeElement).fontFamily;
    return familia || 'sans-serif';
  }

  private hayLienzo2d(): boolean {
    if (typeof document === 'undefined') return false;
    try {
      return !!document.createElement('canvas').getContext('2d');
    } catch {
      return false;
    }
  }

  private crearGrafica(lienzo: HTMLElement): echarts.ECharts {
    const grafica = echarts.init(lienzo, undefined, { renderer: 'canvas', width: 'auto', height: 'auto' });
    this.generacionDeLaGrafica = generacionDeModulos();
    grafica.on('datazoom', () => {
      if (!this.zoomTemporal()) return;
      const v = this.ventanaTemporal();
      if (v) {
        const amplitud = v.max - v.min;
        const desde = Math.round(v.min + (amplitud * v.start) / 100);
        const hasta = Math.round(v.min + (amplitud * v.end) / 100);
        this.fechasVisibles.emit({ desde, hasta });
        if (this.zoomObjetivo()) {
          const f = new Intl.DateTimeFormat(document.documentElement.lang || undefined, {
            dateStyle: 'medium',
            timeZone: 'UTC',
          });
          this.textoDelRango.set(f.format(desde) + ' · ' + f.format(hasta));
        }
      }
    });
    grafica.on('click', (evento: { name?: string; data?: unknown }) => {
      const id = (evento.data as { id?: string } | undefined)?.id;
      const elegido = id ?? evento.name;
      if (elegido) this.pick.emit(elegido);
    });
    if (typeof ResizeObserver === 'function') {
      this.observador = new ResizeObserver(() => this.grafica?.resize());
      this.observador.observe(lienzo);
    }
    return grafica;
  }

  private soltarGrafica(): void {
    this.observador?.disconnect();
    this.observador = null;
    this.grafica?.dispose();
    this.grafica = null;
  }

  ngOnDestroy(): void {
    this.soltarGrafica();
  }
}
