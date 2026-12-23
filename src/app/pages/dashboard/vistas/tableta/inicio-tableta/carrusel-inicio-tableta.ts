import {
  Component,
  Directive,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';
import { IconComponent } from '@ui/icon';
import { ROTACION_DE_CARRUSEL_MS } from '@ui/carrusel-paginas';

@Directive({
  selector: '[finDiapositivaInicio]',
  host: {
    role: 'group',
    '[style.display]': 'visible() ? null : "none"',
    '[attr.aria-hidden]': 'visible() ? null : "true"',
    '[attr.aria-label]': 'finDiapositivaInicio()',
  },
})
export class DiapositivaInicioDirective {
  readonly finDiapositivaInicio = input.required<string>();
  readonly visible = signal(false);
  readonly eje = signal<'horizontal' | 'vertical'>('horizontal');
  readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    afterRenderEffect((limpiar) => {
      if (
        !this.visible() ||
        typeof this.elemento.animate !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;
      const inicial = this.eje() === 'vertical' ? 'translateY(12px)' : 'translateX(12px)';
      const animacion = this.elemento.animate(
        [
          { opacity: 0.55, transform: inicial },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 220, easing: 'ease-out' },
      );
      limpiar(() => animacion.cancel());
    });
  }
}

@Component({
  selector: 'fin-carrusel-inicio-tableta',
  imports: [HlmButton, IconComponent],
  host: {
    class:
      'flex h-full min-h-0 min-w-0 flex-col overflow-hidden [&_.shadow-card]:shadow-none [&_.rounded-card]:rounded-none',
    '[class.rounded-card]': 'superficieDatos()',
    '[class.bg-card]': 'superficieDatos()',
    '[attr.data-superficie-integrada]': 'superficieDatos() ? "true" : null',
  },
  template: `
    @if (plegarActivo() && nombreActivo()) {
      <h2 class="min-w-0 px-3 text-base font-bold">
        <button
          hlmBtn
          type="button"
          variant="ghost"
          data-slot="carrusel-plegar-activo"
          class="h-auto min-h-11 justify-start gap-2 rounded-md border-0! bg-transparent! px-0 text-base font-bold [box-shadow:none]! focus-visible:outline-2 focus-visible:outline-ring"
          [attr.aria-expanded]="activoAbierto()"
          (click)="alternarActivo()"
        >
          <fin-icon name="next" [class.rotate-90]="activoAbierto()" />{{ nombreActivo() }}
        </button>
      </h2>
    }
    <div
      #pista
      data-slot="carrusel-pista"
      [class.hidden]="plegarActivo() && !activoAbierto()"
      [class]="plegarActivo() ? '[&_h2]:sr-only' : ''"
      class="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain"
      [style.touch-action]="eje() === 'vertical' && !requiereScroll() ? 'none' : 'pan-y'"
      [attr.aria-label]="etiqueta()"
      [attr.aria-roledescription]="i18n.t('carousel.roleCarousel')"
      role="region"
      tabindex="0"
      aria-keyshortcuts="Space"
      [attr.aria-description]="i18n.t(pausado() ? 'dashboard.tablet.carousel.play' : 'dashboard.tablet.carousel.pause')"
      (keydown.space)="alternarPausa($event)"
      (touchstart)="iniciarGesto($event)"
      (touchend)="terminarGesto($event)"
      (touchcancel)="inicio = null"
      (pointerenter)="alEntrar($event)"
      (pointerleave)="ratonEncima.set(false)"
      (pointerdown)="presionado.set(true)"
      (window:pointerup)="presionado.set(false)"
      (window:pointercancel)="presionado.set(false)"
      (focusin)="alEnfocar($event)"
      (focusout)="focoTeclado.set(false)"
    >
      <ng-content />
    </div>
    @if (paginas().length > 1) {
      <div
        class="flex h-6 shrink-0 min-w-0 items-end justify-center [touch-action:none]"
        data-slot="puntos-tableta"
        role="group"
        [attr.aria-label]="etiqueta()"
        (touchstart)="iniciarGesto($event)"
        (touchend)="terminarGesto($event)"
        (touchcancel)="inicio = null"
      >
        @for (pagina of paginas(); track pagina) {
          <button
            hlmBtn
            type="button"
            variant="ghost"
            class="relative z-10 h-11 min-h-11 w-11 min-w-11 rounded-full border-0! bg-transparent! p-0 [box-shadow:none]! focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            data-slot="carrusel-punto"
            [attr.aria-label]="i18n.t('carousel.goTo', { name: pagina.finDiapositivaInicio() })"
            [attr.aria-current]="$index === indice() ? 'true' : null"
            (click)="elegir($index)"
            (keydown)="conTeclado($event)"
          >
            <span
              class="absolute bottom-[9px] size-1.5 rounded-full"
              [class]="$index === indice() ? 'bg-primary' : 'bg-muted-foreground/60'"
            ></span>
          </button>
        }
      </div>
    }
  `,
})
export class CarruselInicioTabletaComponent {
  readonly etiqueta = input.required<string>();
  readonly superficieDatos = input(false);
  readonly plegarActivo = input(false);
  readonly eje = input<'horizontal' | 'vertical'>('horizontal');
  protected readonly i18n = inject(I18nService);
  protected readonly paginas = contentChildren(DiapositivaInicioDirective);
  protected readonly indice = signal(0);
  private readonly auto = signal(false);
  protected readonly pausado = signal(false);
  protected readonly presionado = signal(false);
  protected readonly ratonEncima = signal(false);
  protected readonly focoTeclado = signal(false);
  private readonly reinicio = signal(0);
  protected readonly requiereScroll = signal(false);
  private readonly pista = viewChild<ElementRef<HTMLElement>>('pista');
  protected readonly activoAbierto = signal(true);
  protected readonly nombreActivo = computed(() => this.paginas()[this.indice()]?.finDiapositivaInicio() ?? '');
  protected alternarActivo(): void {
    this.activoAbierto.update((abierto) => !abierto);
    this.reinicio.update((valor) => valor + 1);
  }
  private readonly numero = computed(() => this.paginas().length);
  protected inicio: { x: number; y: number } | null = null;

  constructor() {
    afterNextRender(() => {
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.auto.set(true);
    });
    effect(() => {
      const paginas = this.paginas();
      const indice = Math.min(this.indice(), Math.max(0, paginas.length - 1));
      if (indice !== this.indice()) this.indice.set(indice);
      paginas.forEach((pagina, posicion) => {
        pagina.visible.set(posicion === indice);
        pagina.eje.set(this.eje());
      });
    });
    afterRenderEffect((limpiar) => {
      const pista = this.pista()?.nativeElement;
      const activa = this.paginas()[this.indice()]?.elemento;
      if (!pista || !activa) return;
      pista.scrollTop = 0;
      const medir = () => this.requiereScroll.set(pista.scrollHeight > pista.clientHeight + 1);
      medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(medir);
      observador.observe(pista);
      observador.observe(activa);
      limpiar(() => observador.disconnect());
    });
    effect((limpiar) => {
      const total = this.numero();
      this.reinicio();
      if (!this.auto() || total < 2 || this.pausado() || this.presionado() || this.ratonEncima() || this.focoTeclado())
        return;
      const id = window.setInterval(() => {
        if (document.visibilityState === 'visible') this.indice.update((indice) => (indice + 1) % total);
      }, ROTACION_DE_CARRUSEL_MS);
      limpiar(() => window.clearInterval(id));
    });
  }

  protected alEntrar(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse') this.ratonEncima.set(true);
  }

  protected alEnfocar(evento: FocusEvent): void {
    this.focoTeclado.set(evento.target instanceof HTMLElement && evento.target.matches(':focus-visible'));
  }

  protected alternarPausa(evento: Event): void {
    if (evento.target !== this.pista()?.nativeElement) return;
    evento.preventDefault();
    this.pausado.update((estado) => !estado);
  }

  protected elegir(indice: number): void {
    this.reinicio.update((valor) => valor + 1);
    const total = this.numero();
    if (total) this.indice.set((indice + total) % total);
  }

  protected conTeclado(evento: KeyboardEvent): void {
    const eje = this.eje();
    const siguiente = evento.key === (eje === 'vertical' ? 'ArrowDown' : 'ArrowRight');
    const anterior = evento.key === (eje === 'vertical' ? 'ArrowUp' : 'ArrowLeft');
    if (!siguiente && !anterior && evento.key !== 'Home' && evento.key !== 'End') return;
    evento.preventDefault();
    this.elegir(
      evento.key === 'Home' ? 0 : evento.key === 'End' ? this.numero() - 1 : this.indice() + (siguiente ? 1 : -1),
    );
  }

  protected iniciarGesto(evento: TouchEvent): void {
    const punto = evento.touches[0];
    this.inicio = evento.touches.length === 1 && punto ? { x: punto.clientX, y: punto.clientY } : null;
  }

  protected terminarGesto(evento: TouchEvent): void {
    const origen = this.inicio;
    this.inicio = null;
    const punto = evento.changedTouches[0];
    if (!origen || !punto) return;
    const x = punto.clientX - origen.x;
    const y = punto.clientY - origen.y;
    const vertical = this.eje() === 'vertical';
    const principal = vertical ? y : x;
    const secundario = vertical ? x : y;
    if (Math.abs(principal) >= 48 && Math.abs(principal) > 1.3 * Math.abs(secundario)) {
      this.elegir(this.indice() + (principal < 0 ? 1 : -1));
    }
  }
}
