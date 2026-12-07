import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CarruselPaginasComponent, PaginaDirective, alturaDeLasPaginas, paginaMasCercana } from './index';

@Component({
  imports: [CarruselPaginasComponent, PaginaDirective],
  template: `
    <fin-carrusel-paginas ariaLabel="Gráficas" [etiquetas]="etiquetas" [porVista]="porVista()" [(pagina)]="pagina">
      @for (n of paginas(); track n) {
        <section finPagina>Contenido {{ n }}</section>
      }
    </fin-carrusel-paginas>
  `,
})
class Anfitrion {
  readonly paginas = signal([1, 2, 3]);
  etiquetas = ['Tendencia', 'Categorías', 'Flujo'];
  readonly porVista = signal(1);
  readonly pagina = signal(0);
}

function montar() {
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    raiz,
    pista: raiz.querySelector('[data-slot=carrusel-pista]') as HTMLElement,
    puntos: () => [...raiz.querySelectorAll<HTMLButtonElement>('[data-slot=carrusel-punto]')],
    paginas: () => [...raiz.querySelectorAll<HTMLElement>('[finPagina]')],
  };
}

describe('paginaMasCercana', () => {
  const inicios = [0, 300, 600, 900];

  it.each([
    [0, 0],
    [140, 0],
    [160, 1],
    [610, 2],
    [900, 3],
  ])('con scrollLeft %i elige la página %i', (scroll, esperada) => {
    expect(paginaMasCercana(scroll, inicios, 300, 1200)).toBe(esperada);
  });

  it('al final del recorrido elige la última aunque no alcance su inicio', () => {
    expect(paginaMasCercana(600, inicios, 600, 1200)).toBe(3);
  });

  it('sin páginas devuelve 0', () => {
    expect(paginaMasCercana(0, [], 300, 300)).toBe(0);
  });
});

describe('alturaDeLasPaginas', () => {
  it('sigue a la página visible y no a la más alta del carrusel', () => {
    expect(alturaDeLasPaginas([200, 340, 120], 0, 1)).toBe(200);
    expect(alturaDeLasPaginas([200, 340, 120], 1, 1)).toBe(340);
    expect(alturaDeLasPaginas([200, 340, 120], 2, 1)).toBe(120);
  });
  it('con varias por vista toma la más alta de las visibles', () => {
    expect(alturaDeLasPaginas([200, 340, 120], 0, 2)).toBe(340);
    expect(alturaDeLasPaginas([200, 340, 120], 2, 2)).toBe(340);
  });
  it('sin medidas no fija altura', () => {
    expect(alturaDeLasPaginas([], 0, 1)).toBeNull();
    expect(alturaDeLasPaginas([0, 0], 0, 1)).toBeNull();
  });
});

describe('fin-carrusel-paginas', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('renderiza N páginas y N puntos', () => {
    const { paginas, puntos } = montar();
    expect(paginas()).toHaveLength(3);
    expect(puntos()).toHaveLength(3);
  });

  it('la pista es un carrusel con nombre accesible y snap obligatorio sin barra', () => {
    const { pista } = montar();
    expect(pista.getAttribute('aria-roledescription')).toBe('carrusel');
    expect(pista.getAttribute('aria-label')).toBe('Gráficas');
    expect(pista.className).toContain('snap-x');
    expect(pista.className).toContain('snap-mandatory');
    expect(pista.className).toContain('overflow-x-auto');
    expect(pista.className).toContain('motion-reduce:scroll-auto');
  });

  it('cada página es un grupo con diapositiva y "n de total"', () => {
    const { paginas } = montar();
    paginas().forEach((pagina, i) => {
      expect(pagina.getAttribute('role')).toBe('group');
      expect(pagina.getAttribute('aria-roledescription')).toBe('diapositiva');
      expect(pagina.getAttribute('aria-label')).toBe(`${i + 1} de 3`);
      expect(pagina.style.scrollSnapAlign).toBe('start');
    });
  });

  it('el ancho de página depende de porVista', () => {
    const { fixture, pista, paginas } = montar();
    expect(pista.style.getPropertyValue('--fin-por-vista')).toBe('1');
    fixture.componentInstance.porVista.set(2);
    fixture.detectChanges();
    expect(pista.style.getPropertyValue('--fin-por-vista')).toBe('2');
    expect(paginas()[0].className).toContain('var(--fin-por-vista');
  });

  it('los puntos llevan la etiqueta de la página y marcan la activa', () => {
    const { puntos } = montar();
    expect(puntos().map((p) => p.getAttribute('aria-label'))).toEqual([
      'Ir a Tendencia',
      'Ir a Categorías',
      'Ir a Flujo',
    ]);
    expect(puntos().map((p) => p.getAttribute('aria-current'))).toEqual(['true', null, null]);
  });

  it('sin etiquetas los puntos dicen "Página n de total"', () => {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.etiquetas = [];
    fixture.detectChanges();
    const punto = fixture.nativeElement.querySelector('[data-slot=carrusel-punto]') as HTMLElement;
    expect(punto.getAttribute('aria-label')).toBe('Página 1 de 3');
  });

  it('los puntos tienen 44px de área táctil y el activo es alargado y de acento', () => {
    const { puntos } = montar();
    puntos().forEach((punto) => expect(punto.className).toContain('size-11'));
    const marca = (indice: number) => puntos()[indice].querySelector('span')!.className;
    expect(marca(0)).toContain('w-6');
    expect(marca(0)).toContain('bg-primary');
    expect(marca(1)).toContain('w-2');
    expect(marca(1)).not.toContain('bg-primary');
  });

  it('pulsar un punto cambia pagina', () => {
    const { fixture, puntos } = montar();
    puntos()[2].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.pagina()).toBe(2);
    expect(puntos()[2].getAttribute('aria-current')).toBe('true');
  });

  it('las flechas del teclado cambian de página sin salirse de los extremos', () => {
    const { fixture, pista } = montar();
    const pulsar = (key: string) => {
      pista.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    pulsar('ArrowRight');
    expect(fixture.componentInstance.pagina()).toBe(1);
    pulsar('ArrowRight');
    pulsar('ArrowRight');
    expect(fixture.componentInstance.pagina()).toBe(2);
    pulsar('ArrowLeft');
    expect(fixture.componentInstance.pagina()).toBe(1);
    pulsar('ArrowLeft');
    pulsar('ArrowLeft');
    expect(fixture.componentInstance.pagina()).toBe(0);
  });

  it('la pista se alcanza con teclado', () => {
    const { pista } = montar();
    expect(pista.getAttribute('tabindex')).toBe('0');
  });

  it('las flechas visuales solo existen con puntero fino y se desactivan en los extremos', () => {
    const { fixture, raiz } = montar();
    const anterior = raiz.querySelector('[data-slot=carrusel-anterior]') as HTMLButtonElement;
    const siguiente = raiz.querySelector('[data-slot=carrusel-siguiente]') as HTMLButtonElement;
    expect(anterior.className).toContain('pointer-fine:flex');
    expect(anterior.className).toContain('hidden');
    expect(anterior.disabled).toBe(true);
    expect(siguiente.disabled).toBe(false);
    siguiente.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.pagina()).toBe(1);
    expect(anterior.disabled).toBe(false);
  });

  it('las flechas viven en la fila de los puntos y nunca flotan sobre el contenido', () => {
    const { pista, raiz } = montar();
    const controles = raiz.querySelector('[data-slot=carrusel-controles]')!;
    const anterior = raiz.querySelector('[data-slot=carrusel-anterior]') as HTMLElement;
    const siguiente = raiz.querySelector('[data-slot=carrusel-siguiente]') as HTMLElement;
    expect(controles.contains(anterior)).toBe(true);
    expect(controles.contains(siguiente)).toBe(true);
    expect(pista.contains(anterior)).toBe(false);
    expect(anterior.className).not.toContain('absolute');
    expect(siguiente.className).not.toContain('absolute');
  });

  it('la pista alinea las páginas arriba para que una baja no deje hueco', () => {
    const { pista } = montar();
    expect(pista.className).toContain('items-start');
  });

  it('la pista toma la altura de la página visible al cambiar de página', () => {
    const { fixture, pista, paginas } = montar();
    [200, 340, 120].forEach((alto, indice) =>
      Object.defineProperty(paginas()[indice], 'offsetHeight', { configurable: true, value: alto }),
    );
    fixture.componentInstance.pagina.set(1);
    fixture.detectChanges();
    fixture.detectChanges();
    expect(pista.style.height).toBe('340px');
    fixture.componentInstance.pagina.set(0);
    fixture.detectChanges();
    fixture.detectChanges();
    expect(pista.style.height).toBe('200px');
  });

  it('deslizar actualiza pagina', () => {
    const { fixture, pista, paginas } = montar();
    paginas().forEach((pagina, i) => {
      Object.defineProperty(pagina, 'offsetLeft', { value: i * 300, configurable: true });
    });
    Object.defineProperty(pista, 'clientWidth', { value: 300, configurable: true });
    Object.defineProperty(pista, 'scrollWidth', { value: 900, configurable: true });
    Object.defineProperty(pista, 'offsetLeft', { value: 0, configurable: true });
    pista.scrollLeft = 310;
    pista.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fixture.componentInstance.pagina()).toBe(1);
  });
});

describe('CarruselPaginas con muchas páginas', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('con más de 6 páginas muestra n / total en vez de puntos', () => {
    const { fixture, raiz, puntos } = montar();
    fixture.componentInstance.paginas.set([1, 2, 3, 4, 5, 6, 7]);
    fixture.componentInstance.etiquetas = [];
    fixture.detectChanges();
    fixture.detectChanges();
    expect(puntos()).toHaveLength(0);
    expect(raiz.querySelector('[data-slot=carrusel-contador]')?.textContent?.trim()).toBe('1 / 7');
  });

  it('con 6 páginas o menos muestra puntos en una sola línea', () => {
    const { raiz, puntos } = montar();
    expect(puntos()).toHaveLength(3);
    expect(raiz.querySelector('[data-slot=carrusel-contador]')).toBeNull();
    expect(raiz.querySelector('[data-slot=carrusel-controles]')?.className).toContain('flex-nowrap');
  });
});
