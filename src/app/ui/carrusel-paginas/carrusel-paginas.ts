import {
  Component,
  Directive,
  ElementRef,
  afterRenderEffect,
  afterNextRender,
  DestroyRef,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { I18nService } from '@core/i18n';
import { HlmButton } from '@spartan-ng/helm/button';

const TOLERANCIA_DE_SCROLL = 2;
const MAXIMO_DE_PUNTOS = 3;
export const ROTACION_DE_CARRUSEL_MS = 6000;

export function alturaDeLasPaginas(alturas: readonly number[], pagina: number, porVista: number): number | null {
  const primera = Math.max(0, Math.min(pagina, alturas.length - porVista));
  const alto = Math.max(0, ...alturas.slice(primera, primera + porVista));
  return alto > 0 ? alto : null;
}

export function paginaMasCercana(
  desplazamiento: number,
  inicios: readonly number[],
  anchoVisible: number,
  anchoTotal: number,
): number {
  if (inicios.length === 0) return 0;
  if (anchoTotal > anchoVisible && desplazamiento + anchoVisible >= anchoTotal - TOLERANCIA_DE_SCROLL) {
    return inicios.length - 1;
  }
  let mejor = 0;
  inicios.forEach((inicio, indice) => {
    if (Math.abs(inicio - desplazamiento) < Math.abs(inicios[mejor] - desplazamiento)) mejor = indice;
  });
  return mejor;
}

@Directive({
  selector: '[finPagina]',
  host: {
    role: 'group',
    '[attr.aria-roledescription]': 'i18n.t("carousel.roleSlide")',
    '[attr.aria-label]': 'i18n.t("carousel.slideOf", { n: posicion().n, total: posicion().total })',
    '[style.scroll-snap-align]': '"start"',
    class:
      'min-w-0 shrink-0 grow-0 basis-[calc((100%_-_(var(--fin-por-vista,1)_-_1)_*_var(--fin-separacion,0.75rem))_/_var(--fin-por-vista,1))]',
  },
})
export class PaginaDirective {
  protected readonly i18n = inject(I18nService);
  readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly posicion = signal({ n: 1, total: 1 });
}

@Component({
  selector: 'fin-carrusel-paginas',
  imports: [HlmButton],
  host: {
    class: 'block min-w-0',
    '(pointerenter)': 'alEntrar($event)',
    '(pointerleave)': 'ratonEncima.set(false)',
    '(pointerdown)': 'presionado.set(true)',
    '(window:pointerup)': 'presionado.set(false)',
    '(window:pointercancel)': 'presionado.set(false)',
    '(focusin)': 'alEnfocar($event)',
    '(focusout)': 'alSalirFoco($event)',
  },
  template: `
    <div
      #pista
      data-slot="carrusel-pista"
      tabindex="0"
      class="relative flex min-w-0 snap-x snap-mandatory items-start gap-(--fin-separacion) overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth transition-[height] motion-reduce:transition-none rounded-(--radius) [--fin-separacion:0.75rem] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
      [style.--fin-por-vista]="porVista()"
      [style.height.px]="altura()"
      [attr.aria-roledescription]="i18n.t('carousel.roleCarousel')"
      [attr.aria-label]="ariaLabel()"
      (scroll)="alDeslizar()"
      (scrollend)="destino = null"
      (pointerdown)="destino = null"
      (wheel)="destino = null; reiniciarRotacion()"
      [attr.aria-keyshortcuts]="rotacionAutomatica() ? 'Space' : null"
      [attr.aria-description]="
        rotacionAutomatica()
          ? i18n.t(pausado() ? 'dashboard.tablet.carousel.play' : 'dashboard.tablet.carousel.pause')
          : null
      "
      (keydown)="alPulsarTecla($event)"
    >
      <ng-content />
    </div>
    @if (ultimaPagina() > 0) {
      <div
        class="flex flex-nowrap items-center justify-center"
        data-slot="carrusel-controles"
        role="group"
        [attr.aria-label]="i18n.t('carousel.pages')"
      >
        @for (punto of puntos(); track punto.indice) {
          <button
            hlmBtn
            type="button"
            variant="ghost"
            data-slot="carrusel-punto"
            class="h-6 min-h-6 w-8 min-w-8 pointer-coarse:size-11 pointer-coarse:min-h-11 pointer-coarse:min-w-11 rounded-full border-0! bg-transparent! p-0 [box-shadow:none]! focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            [attr.aria-label]="punto.etiqueta"
            [attr.aria-current]="punto.indice === pagina() ? 'true' : null"
            (click)="elegir(punto.indice)"
            (keydown)="alPulsarTecla($event)"
          >
            <span
              class="size-1.5 rounded-full"
              [class]="punto.indice === pagina() ? 'bg-primary' : 'bg-muted-foreground/60'"
            ></span>
          </button>
        }
      </div>
    }
  `,
})
export class CarruselPaginasComponent {
  protected readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destruir = inject(DestroyRef);
  private readonly auto = signal(false);
  private readonly enPantalla = signal(false);
  protected readonly pausado = signal(false);
  protected readonly presionado = signal(false);
  protected readonly ratonEncima = signal(false);
  private readonly foco = signal(false);
  private readonly reinicio = signal(0);
  readonly ariaLabel = input.required<string>();
  readonly etiquetas = input<string[]>([]);
  readonly porVista = input(1);
  readonly ventanaCompleta = input(false);
  readonly rotacionAutomatica = input(true);
  readonly pagina = model(0);

  private readonly pista = viewChild.required<ElementRef<HTMLElement>>('pista');
  private readonly paginas = contentChildren(PaginaDirective, { descendants: true });
  protected readonly total = computed(() => this.paginas().length);
  protected readonly ultimaPagina = computed(() =>
    Math.max(0, this.total() - (this.ventanaCompleta() ? Math.floor(this.porVista()) : 1)),
  );
  protected destino: number | null = null;
  protected readonly altura = signal<number | null>(null);

  protected readonly puntos = computed(() => {
    const total = this.ultimaPagina() + 1;
    const cantidad = Math.min(total, MAXIMO_DE_PUNTOS);
    const primero = Math.max(0, Math.min(this.pagina() - 1, total - cantidad));
    const etiquetas = this.etiquetas();
    return Array.from({ length: cantidad }, (_, offset) => {
      const indice = primero + offset;
      return {
        indice,
        etiqueta: etiquetas[indice]
          ? this.i18n.t('carousel.goTo', { name: etiquetas[indice] })
          : this.i18n.t('carousel.page', { n: indice + 1, total }),
      };
    });
  });

  constructor() {
    afterNextRender(() => {
      const movimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      const actualizar = () => this.auto.set(!movimiento?.matches);
      actualizar();
      movimiento?.addEventListener?.('change', actualizar);
      this.destruir.onDestroy(() => movimiento?.removeEventListener?.('change', actualizar));
      if (typeof IntersectionObserver === 'undefined') {
        this.enPantalla.set(true);
        return;
      }
      const observador = new IntersectionObserver(([entrada]) => this.enPantalla.set(entrada.isIntersecting));
      observador.observe(this.host);
      this.destruir.onDestroy(() => observador.disconnect());
    });
    effect((limpiar) => {
      const fin = this.ultimaPagina();
      this.reinicio();
      if (
        !this.rotacionAutomatica() ||
        !this.auto() ||
        !this.enPantalla() ||
        !fin ||
        this.pausado() ||
        this.presionado() ||
        this.ratonEncima() ||
        this.foco()
      )
        return;
      const timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') this.ir((this.pagina() + 1) % (fin + 1));
      }, ROTACION_DE_CARRUSEL_MS);
      limpiar(() => window.clearInterval(timer));
    });
  }

  protected alEntrar(evento: PointerEvent): void {
    if (evento.pointerType === 'mouse') this.ratonEncima.set(true);
  }

  protected alEnfocar(evento: FocusEvent): void {
    this.foco.set(
      evento.target instanceof HTMLElement &&
        evento.target.matches(':focus-visible, input, textarea, select, [contenteditable=true]'),
    );
  }

  protected alSalirFoco(evento: FocusEvent): void {
    if (!(evento.relatedTarget instanceof Node) || !this.host.contains(evento.relatedTarget)) this.foco.set(false);
  }

  protected reiniciarRotacion(): void {
    this.reinicio.update((valor) => valor + 1);
  }

  protected elegir(indice: number): void {
    this.reiniciarRotacion();
    this.ir(indice);
  }

  private readonly numerarPaginas = effect(() => {
    const paginas = this.paginas();
    paginas.forEach((pagina, indice) => pagina.posicion.set({ n: indice + 1, total: paginas.length }));
  });

  private readonly observarPaginas = afterRenderEffect((limpiar) => {
    const paginas = this.paginas();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(() => this.medirAltura());
    paginas.forEach((pagina) => observador.observe(pagina.elemento));
    limpiar(() => observador.disconnect());
  });

  private readonly seguirPaginaVisible = afterRenderEffect(() => {
    this.pagina();
    this.porVista();
    this.paginas();
    untracked(() => this.medirAltura());
  });

  private medirAltura(): void {
    const alturas = this.paginas().map((pagina) => pagina.elemento.offsetHeight);
    this.altura.set(alturaDeLasPaginas(alturas, this.pagina(), this.porVista()));
  }

  private readonly desplazarALaPagina = afterRenderEffect(() => {
    const indice = this.pagina();
    const paginas = this.paginas();
    untracked(() => {
      const pista = this.pista().nativeElement;
      if (this.ventanaCompleta() && indice > this.ultimaPagina()) {
        this.ir(this.ultimaPagina());
        return;
      }
      const inicio = paginas[indice]?.elemento.offsetLeft;
      if (inicio === undefined) return;
      const maximo = Math.max(0, pista.scrollWidth - pista.clientWidth);
      const objetivo = Math.min(inicio, maximo);
      if (Math.abs(pista.scrollLeft - objetivo) <= TOLERANCIA_DE_SCROLL) return;
      this.destino = objetivo;
      pista.scrollLeft = objetivo;
    });
  });

  protected ir(indice: number): void {
    const limitado = Math.max(0, Math.min(indice, this.ultimaPagina()));
    if (limitado !== this.pagina()) this.pagina.set(limitado);
  }

  protected alPulsarTecla(evento: KeyboardEvent): void {
    if (evento.target !== evento.currentTarget) return;
    if (this.rotacionAutomatica() && evento.key === ' ' && evento.target === this.pista().nativeElement) {
      evento.preventDefault();
      this.pausado.update((valor) => !valor);
      return;
    }
    const destinos: Record<string, number> = {
      ArrowLeft: this.pagina() - 1,
      ArrowRight: this.pagina() + 1,
      Home: 0,
      End: this.ultimaPagina(),
    };
    if (!(evento.key in destinos)) return;
    evento.preventDefault();
    this.elegir(destinos[evento.key]);
    if (evento.key === 'Home' || evento.key === 'End') {
      // Interrumpe un desplazamiento animado anterior, incluso si la página lógica ya coincide.
      const pista = this.pista().nativeElement;
      const extremo = evento.key === 'Home' ? 0 : Math.max(0, pista.scrollWidth - pista.clientWidth);
      this.destino = extremo;
      pista.scrollTo({ left: extremo, behavior: 'instant' });
    }
  }

  protected alDeslizar(): void {
    const pista = this.pista().nativeElement;
    if (this.destino !== null) {
      if (Math.abs(pista.scrollLeft - this.destino) <= TOLERANCIA_DE_SCROLL) this.destino = null;
      return;
    }
    const inicios = this.paginas().map((pagina) => pagina.elemento.offsetLeft);
    const indice = Math.min(
      this.ultimaPagina(),
      paginaMasCercana(pista.scrollLeft, inicios, pista.clientWidth, pista.scrollWidth),
    );
    if (indice !== this.pagina()) this.elegir(indice);
  }
}
