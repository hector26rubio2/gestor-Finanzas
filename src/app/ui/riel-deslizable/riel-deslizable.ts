import { Component, ElementRef, afterRenderEffect, computed, inject, input, signal, viewChild } from '@angular/core';
import { I18nService } from '@core/i18n';

@Component({
  selector: 'fin-riel-deslizable',
  host: { class: 'relative block min-w-0' },
  template: `
    <div
      #pista
      data-slot="pista-riel-tableta"
      tabindex="0"
      role="region"
      [attr.aria-label]="etiqueta()"
      [attr.aria-roledescription]="i18n.t('carousel.roleCarousel')"
      class="min-w-0 overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      (scroll)="medir()"
      (keydown)="navegar($event)"
    >
      <div #contenido class="w-max min-w-full"><ng-content /></div>
    </div>
    @if (hayAntes()) {
      <span
        aria-hidden="true"
        data-slot="riel-continuidad-izquierda"
        class="pointer-events-none absolute inset-y-0 start-0 w-4 bg-linear-to-r from-card to-transparent"
      ></span>
    }
    @if (hayDespues()) {
      <span
        aria-hidden="true"
        data-slot="riel-continuidad-derecha"
        class="pointer-events-none absolute inset-y-0 end-0 w-4 bg-linear-to-l from-card to-transparent"
      ></span>
    }
  `,
})
export class RielDeslizableComponent {
  readonly etiqueta = input.required<string>();
  protected readonly i18n = inject(I18nService);
  private readonly pista = viewChild<ElementRef<HTMLElement>>('pista');
  private readonly contenido = viewChild<ElementRef<HTMLElement>>('contenido');
  private readonly medidas = signal({ ancho: 0, recorrido: 0, izquierda: 0 });
  protected readonly hayAntes = computed(() => this.medidas().izquierda > 2);
  protected readonly hayDespues = computed(() => this.medidas().recorrido - this.medidas().izquierda > 2);
  private readonly puntos = computed(() => {
    const { ancho, recorrido } = this.medidas();
    if (!ancho || recorrido <= 2) return [0];
    const total = Math.min(6, Math.ceil(recorrido / ancho) + 1);
    return Array.from({ length: total }, (_, indice) => (indice * recorrido) / (total - 1));
  });
  protected readonly activo = computed(() => {
    const actual = this.medidas().izquierda;
    return this.puntos().reduce(
      (mejor, valor, i, puntos) => (Math.abs(valor - actual) < Math.abs(puntos[mejor] - actual) ? i : mejor),
      0,
    );
  });

  constructor() {
    afterRenderEffect((limpiar) => {
      const pista = this.pista()?.nativeElement;
      const contenido = this.contenido()?.nativeElement;
      if (!pista || !contenido) return;
      this.medir();
      if (typeof ResizeObserver === 'undefined') return;
      const observador = new ResizeObserver(() => this.medir());
      observador.observe(pista);
      observador.observe(contenido);
      limpiar(() => observador.disconnect());
    });
  }

  protected medir(): void {
    const pista = this.pista()?.nativeElement;
    if (!pista) return;
    const medida = {
      ancho: pista.clientWidth,
      recorrido: Math.max(0, pista.scrollWidth - pista.clientWidth),
      izquierda: pista.scrollLeft,
    };
    this.medidas.update((actual) =>
      actual.ancho === medida.ancho && actual.recorrido === medida.recorrido && actual.izquierda === medida.izquierda
        ? actual
        : medida,
    );
  }

  protected ir(izquierda: number): void {
    const pista = this.pista()?.nativeElement;
    if (!pista) return;
    pista.scrollTo({ left: izquierda, behavior: 'instant' });
    this.medir();
  }

  protected navegar(evento: KeyboardEvent): void {
    if (evento.target !== this.pista()?.nativeElement) return;
    const puntos = this.puntos();
    const actual = this.activo();
    const destino =
      evento.key === 'Home'
        ? 0
        : evento.key === 'End'
          ? puntos.length - 1
          : evento.key === 'ArrowLeft'
            ? actual - 1
            : evento.key === 'ArrowRight'
              ? actual + 1
              : -2;
    if (destino < -1) return;
    evento.preventDefault();
    this.ir(puntos[Math.max(0, Math.min(destino, puntos.length - 1))]);
  }
}
