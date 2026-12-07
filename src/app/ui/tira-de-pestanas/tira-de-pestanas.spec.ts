import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TiraDePestanasDirective } from './tira-de-pestanas';

@Component({
  imports: [TiraDePestanasDirective],
  template: `
    <div finTiraDePestanas data-testid="tira">
      @for (id of ids; track id) {
        <button
          [attr.data-id]="id"
          [attr.aria-selected]="activa() === id"
          [attr.data-state]="activa() === id ? 'active' : 'inactive'"
        >
          {{ id }}
        </button>
      }
    </div>
  `,
})
class AnfitrionComponent {
  readonly ids = ['a', 'b', 'c', 'd'];
  readonly activa = signal('c');
}

function medidas(tira: HTMLElement, valores: { scrollLeft: number; scrollWidth: number; clientWidth: number }) {
  Object.entries(valores).forEach(([clave, valor]) =>
    Object.defineProperty(tira, clave, { configurable: true, writable: true, value: valor }),
  );
}

describe('tira de pestañas', () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    scrollIntoView.mockReset();
    Element.prototype.scrollIntoView = scrollIntoView;
  });

  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  async function montar() {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(AnfitrionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  it('deja visible la pestaña activa al renderizar', async () => {
    const fixture = await montar();
    const activa = (fixture.nativeElement as HTMLElement).querySelector('[data-id=c]');
    expect(scrollIntoView).toHaveBeenCalled();
    expect(scrollIntoView.mock.instances.at(-1)).toBe(activa);
    expect(scrollIntoView.mock.calls.at(-1)![0]).toMatchObject({ block: 'nearest' });
  });

  it('vuelve a desplazar al cambiar la pestaña activa', async () => {
    const fixture = await montar();
    scrollIntoView.mockClear();
    fixture.componentInstance.activa.set('a');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    const activa = (fixture.nativeElement as HTMLElement).querySelector('[data-id=a]');
    expect(scrollIntoView.mock.instances.at(-1)).toBe(activa);
  });

  it('desvanece solo el borde derecho cuando hay más pestañas a la derecha', async () => {
    const fixture = await montar();
    const tira = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid=tira]')!;
    medidas(tira, { scrollLeft: 0, scrollWidth: 600, clientWidth: 300 });
    tira.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(tira.style.maskImage).toContain('linear-gradient');
    expect(tira.style.maskImage).toContain('to right, rgb(0, 0, 0) calc(100% - 1.5rem), transparent');
  });

  it('desvanece ambos bordes en mitad del recorrido y ninguno sin desborde', async () => {
    const fixture = await montar();
    const tira = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid=tira]')!;
    medidas(tira, { scrollLeft: 100, scrollWidth: 600, clientWidth: 300 });
    tira.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(tira.style.maskImage).toContain('transparent');
    expect(tira.style.maskImage).toContain('rgb(0, 0, 0) 1.5rem');
    expect(tira.style.maskImage).toContain('rgb(0, 0, 0) calc(100% - 1.5rem)');

    medidas(tira, { scrollLeft: 0, scrollWidth: 300, clientWidth: 300 });
    tira.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(tira.style.maskImage).toBe('');
  });
});
