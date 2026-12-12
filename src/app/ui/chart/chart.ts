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
    '[class.block]': '!tabla()',
    '[class.flex]': '!!tabla()',
    '[class.flex-col]': '!!tabla()',
    '[class.h-full]': 'llena()',
    '[class.min-h-40]': 'llena()',
    '[class.flex-1]': 'llena()',
  },
  template: `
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
      [class.invisible]="enTabla()"
      [style.position]="enTabla() ? 'absolute' : 'relative'"
      [attr.aria-label]="ariaLabel()"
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
  readonly height = input<number | 'fill'>(260);
  readonly llena = computed(() => this.height() === 'fill');
  readonly ariaLabel = input(this.i18n.t('chart.defaultAriaLabel'));
  readonly tablaForzada = input<boolean | null>(null);
  readonly tablaCompacta = input(false);
  readonly pick = output<string>();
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
        backgroundColor: p.surface,
        borderColor: p.line,
        textStyle: { color: p.text },
        extraCssText: 'box-shadow: 0 18px 45px rgba(0,0,0,.16); border-radius: 12px;',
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
      this.grafica.setOption(
        {
          ...base,
          ...(option as object),
          tooltip: { ...base.tooltip, ...(propia.tooltip ?? {}) },
          ...(reduceMotion ? { animation: false } : {}),
        },
        true,
      );
      this.pintada.set(true);
    });
  }

  descargar(nombre: string): void {
    if (!this.grafica) return;
    const enlace = document.createElement('a');
    enlace.href = this.grafica.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: this.tema.palette().surface,
    });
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
