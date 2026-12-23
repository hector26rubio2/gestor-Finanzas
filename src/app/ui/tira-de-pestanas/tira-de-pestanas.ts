import { DestroyRef, Directive, ElementRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

const SELECTOR_ACTIVO = '[aria-selected="true"], [data-state="active"], [data-active="true"]';
const DEGRADADO_IZQUIERDO = 'transparent, #000 1.5rem';
const DEGRADADO_DERECHO = '#000 calc(100% - 1.5rem), transparent';

@Directive({
  selector: '[finTiraDePestanas]',
  host: {
    '[style.mask-image]': 'mascara()',
    '[style.-webkit-mask-image]': 'mascara()',
    '[style.box-shadow]': 'indicadorDeBorde()',
    '(scroll)': 'medir()',
    '(focusin)': 'alEnfocar($event)',
  },
})
export class TiraDePestanasDirective {
  readonly tiraActiva = input(true);
  readonly soloScrollInterno = input(false);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly hayMasALaIzquierda = signal(false);
  private readonly hayMasALaDerecha = signal(false);
  private ultimoActivo: Element | null = null;

  readonly mascara = computed(() => {
    const izquierda = this.hayMasALaIzquierda();
    const derecha = this.hayMasALaDerecha();
    if (!this.tiraActiva() || this.soloScrollInterno() || (!izquierda && !derecha)) return null;
    const tramos = [izquierda ? DEGRADADO_IZQUIERDO : null, derecha ? DEGRADADO_DERECHO : null].filter(Boolean);
    return `linear-gradient(to right, ${tramos.join(', ')})`;
  });

  readonly indicadorDeBorde = computed(() => {
    if (!this.tiraActiva() || !this.soloScrollInterno()) return null;
    const color = 'color-mix(in srgb, var(--primary) 45%, transparent)';
    const lados = [
      this.hayMasALaIzquierda() ? 'inset 2px 0 0 ' + color : null,
      this.hayMasALaDerecha() ? 'inset -2px 0 0 ' + color : null,
    ].filter(Boolean);
    return lados.join(', ') || null;
  });

  constructor() {
    afterNextRender(() => {
      if (this.tiraActiva()) this.observar();
    });
  }

  medir(): void {
    const { scrollLeft, scrollWidth, clientWidth } = this.raiz;
    const maximo = scrollWidth - clientWidth;
    this.hayMasALaIzquierda.set(maximo > 1 && scrollLeft > 1);
    this.hayMasALaDerecha.set(maximo > 1 && scrollLeft < maximo - 1);
  }

  private observar(): void {
    this.revelarActivo();
    this.medir();
    const mutaciones = new MutationObserver(() => {
      this.revelarActivo();
      this.medir();
    });
    mutaciones.observe(this.raiz, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'data-state', 'data-active'],
    });
    const tamanos = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.medir());
    tamanos?.observe(this.raiz);
    this.destroyRef.onDestroy(() => {
      mutaciones.disconnect();
      tamanos?.disconnect();
    });
  }

  alEnfocar(evento: FocusEvent): void {
    if (!this.soloScrollInterno() || !this.tiraActiva() || !(evento.target instanceof Element)) return;
    const pestana = evento.target.closest('[role="tab"]');
    if (pestana && this.raiz.contains(pestana)) this.revelarDentro(pestana);
  }

  private revelarDentro(pestana: Element): void {
    const visible = this.raiz.getBoundingClientRect();
    const objetivo = pestana.getBoundingClientRect();
    if (objetivo.left < visible.left) this.raiz.scrollLeft -= visible.left - objetivo.left;
    else if (objetivo.right > visible.right) this.raiz.scrollLeft += objetivo.right - visible.right;
  }

  private revelarActivo(): void {
    const activo = this.raiz.querySelector(SELECTOR_ACTIVO);
    if (!activo || activo === this.ultimoActivo) return;
    this.ultimoActivo = activo;
    if (this.soloScrollInterno()) {
      this.revelarDentro(activo);
      return;
    }
    if (typeof activo.scrollIntoView === 'function') {
      activo.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }
}
