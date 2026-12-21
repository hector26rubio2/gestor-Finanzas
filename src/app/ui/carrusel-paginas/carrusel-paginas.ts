import {
  Component,
  Directive,
  ElementRef,
  afterRenderEffect,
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
import { IconComponent } from '@ui/icon/icon';

const TOLERANCIA_DE_SCROLL = 2;
const MAXIMO_DE_PUNTOS = 6;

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
  imports: [IconComponent],
  host: { class: 'block min-w-0', '[class.flechas-laterales]': 'flechasLaterales() && ultimaPagina() > 0' },
  styles: [
    `
      :host(.flechas-laterales) {
        display: grid;
        grid-template-columns: 2rem minmax(0, 1fr) 2rem;
        align-items: center;
        gap: 0.25rem;
      }
      :host(.flechas-laterales) [data-slot='carrusel-pista'] {
        grid-area: 1 / 2;
      }
      :host(.flechas-laterales) [data-slot='carrusel-controles'] {
        display: contents;
      }
      :host(.flechas-laterales) :is([data-slot='carrusel-anterior'], [data-slot='carrusel-siguiente']) {
        display: flex;
        width: 2rem;
        min-width: 2rem;
      }
      :host(.flechas-laterales) [data-slot='carrusel-anterior'] {
        grid-area: 1 / 1;
      }
      :host(.flechas-laterales) [data-slot='carrusel-siguiente'] {
        grid-area: 1 / 3;
      }
    `,
  ],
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
      (wheel)="destino = null"
      (keydown)="alPulsarTecla($event)"
    >
      <ng-content />
    </div>
    @if (ultimaPagina() > 0) {
      <div
        class="mt-1 flex flex-nowrap items-center justify-center"
        data-slot="carrusel-controles"
        role="group"
        [attr.aria-label]="i18n.t('carousel.pages')"
      >
        <button
          type="button"
          data-slot="carrusel-anterior"
          class="hidden size-11 min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-30 fino:flex"
          [disabled]="pagina() <= 0"
          [attr.aria-label]="i18n.t('carousel.previous')"
          (click)="ir(pagina() - 1)"
        >
          <fin-icon name="previous" />
        </button>
        @if (!flechasLaterales() && comoContador()) {
          <span
            data-slot="carrusel-contador"
            class="min-w-16 px-2 text-center text-sm font-medium tabular-nums text-muted-foreground"
            role="status"
            >{{ pagina() + 1 }} / {{ total() }}</span
          >
        } @else if (!flechasLaterales()) {
          @for (punto of puntos(); track punto.indice) {
            <button
              type="button"
              data-slot="carrusel-punto"
              class="flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring"
              [attr.aria-label]="punto.etiqueta"
              [attr.aria-current]="punto.indice === pagina() ? 'true' : null"
              (click)="ir(punto.indice)"
            >
              <span
                class="block h-2 rounded-full transition-all motion-reduce:transition-none"
                [class]="punto.indice === pagina() ? 'w-6 bg-primary' : 'w-2 bg-muted-foreground/40'"
              ></span>
            </button>
          }
        }
        <button
          type="button"
          data-slot="carrusel-siguiente"
          class="hidden size-11 min-h-11 min-w-11 items-center justify-center rounded-lg text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-30 fino:flex"
          [disabled]="pagina() >= ultimaPagina()"
          [attr.aria-label]="i18n.t('carousel.next')"
          (click)="ir(pagina() + 1)"
        >
          <fin-icon name="next" />
        </button>
      </div>
    }
  `,
})
export class CarruselPaginasComponent {
  protected readonly i18n = inject(I18nService);
  readonly ariaLabel = input.required<string>();
  readonly etiquetas = input<string[]>([]);
  readonly porVista = input(1);
  readonly flechasLaterales = input(false);
  readonly pagina = model(0);

  private readonly pista = viewChild.required<ElementRef<HTMLElement>>('pista');
  private readonly paginas = contentChildren(PaginaDirective, { descendants: true });
  protected readonly total = computed(() => this.paginas().length);
  protected readonly ultimaPagina = computed(() =>
    Math.max(0, this.total() - (this.flechasLaterales() ? Math.floor(this.porVista()) : 1)),
  );
  protected readonly comoContador = computed(() => this.total() > MAXIMO_DE_PUNTOS);
  protected destino: number | null = null;
  protected readonly altura = signal<number | null>(null);

  protected readonly puntos = computed(() => {
    const total = this.total();
    const etiquetas = this.etiquetas();
    return Array.from({ length: total }, (_, indice) => ({
      indice,
      etiqueta: etiquetas[indice]
        ? this.i18n.t('carousel.goTo', { name: etiquetas[indice] })
        : this.i18n.t('carousel.page', { n: indice + 1, total }),
    }));
  });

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
      if (this.flechasLaterales() && indice > this.ultimaPagina()) {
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
    const destinos: Record<string, number> = {
      ArrowLeft: this.pagina() - 1,
      ArrowRight: this.pagina() + 1,
      Home: 0,
      End: this.total() - 1,
    };
    if (!(evento.key in destinos)) return;
    evento.preventDefault();
    this.ir(destinos[evento.key]);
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
    if (indice !== this.pagina()) this.pagina.set(indice);
  }
}
