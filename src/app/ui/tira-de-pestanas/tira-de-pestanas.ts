import { DestroyRef, Directive, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';

const SELECTOR_ACTIVO = '[aria-selected="true"], [data-state="active"], [data-active="true"]';
const DEGRADADO_IZQUIERDO = 'transparent, #000 1.5rem';
const DEGRADADO_DERECHO = '#000 calc(100% - 1.5rem), transparent';

@Directive({
  selector: '[finTiraDePestanas]',
  host: {
    '[style.mask-image]': 'mascara()',
    '[style.-webkit-mask-image]': 'mascara()',
    '(scroll)': 'medir()',
  },
})
export class TiraDePestanasDirective {
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly hayMasALaIzquierda = signal(false);
  private readonly hayMasALaDerecha = signal(false);
  private ultimoActivo: Element | null = null;

  readonly mascara = computed(() => {
    const izquierda = this.hayMasALaIzquierda();
    const derecha = this.hayMasALaDerecha();
    if (!izquierda && !derecha) return null;
    const tramos = [izquierda ? DEGRADADO_IZQUIERDO : null, derecha ? DEGRADADO_DERECHO : null].filter(Boolean);
    return `linear-gradient(to right, ${tramos.join(', ')})`;
  });

  constructor() {
    afterNextRender(() => this.observar());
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

  private revelarActivo(): void {
    const activo = this.raiz.querySelector(SELECTOR_ACTIVO);
    if (!activo || activo === this.ultimoActivo) return;
    this.ultimoActivo = activo;
    if (typeof activo.scrollIntoView === 'function') {
      activo.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  }
}
