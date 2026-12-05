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
  host: { class: 'block min-w-0' },
  template: `
    <div class="relative">
      <div
        #pista
        data-slot="carrusel-pista"
        tabindex="0"
        class="relative flex min-w-0 snap-x snap-mandatory gap-(--fin-separacion) overflow-x-auto overscroll-x-contain scroll-smooth rounded-(--radius) [--fin-separacion:0.75rem] [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden"
        [style.--fin-por-vista]="porVista()"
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
      <button
        type="button"
        data-slot="carrusel-anterior"
        class="absolute start-2 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-0 pointer-fine:flex"
        [disabled]="pagina() <= 0"
        [attr.aria-label]="i18n.t('carousel.previous')"
        (click)="ir(pagina() - 1)"
      >
        <fin-icon name="previous" />
      </button>
      <button
        type="button"
        data-slot="carrusel-siguiente"
        class="absolute end-2 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-md hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-0 pointer-fine:flex"
        [disabled]="pagina() >= total() - 1"
        [attr.aria-label]="i18n.t('carousel.next')"
        (click)="ir(pagina() + 1)"
      >
        <fin-icon name="next" />
      </button>
    </div>
    @if (total() > 1) {
      <div
        class="mt-1 flex flex-wrap items-center justify-center"
        role="group"
        [attr.aria-label]="i18n.t('carousel.pages')"
      >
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
      </div>
    }
  `,
})
export class CarruselPaginasComponent {
  protected readonly i18n = inject(I18nService);
  readonly ariaLabel = input.required<string>();
  readonly etiquetas = input<string[]>([]);
  readonly porVista = input(1);
  readonly pagina = model(0);

  private readonly pista = viewChild.required<ElementRef<HTMLElement>>('pista');
  private readonly paginas = contentChildren(PaginaDirective, { descendants: true });
  protected readonly total = computed(() => this.paginas().length);
  protected destino: number | null = null;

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

  private readonly desplazarALaPagina = afterRenderEffect(() => {
    const indice = this.pagina();
    const paginas = this.paginas();
    untracked(() => {
      const pista = this.pista().nativeElement;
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
    const limitado = Math.max(0, Math.min(indice, this.total() - 1));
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
  }

  protected alDeslizar(): void {
    const pista = this.pista().nativeElement;
    if (this.destino !== null) {
      if (Math.abs(pista.scrollLeft - this.destino) <= TOLERANCIA_DE_SCROLL) this.destino = null;
      return;
    }
    const inicios = this.paginas().map((pagina) => pagina.elemento.offsetLeft);
    const indice = paginaMasCercana(pista.scrollLeft, inicios, pista.clientWidth, pista.scrollWidth);
    if (indice !== this.pagina()) this.pagina.set(indice);
  }
}
