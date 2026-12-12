import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CIFRA_OCULTA, TarjetaDestacadaComponent } from './tarjeta-destacada';

function montar(ocultable = true) {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(TarjetaDestacadaComponent);
  fixture.componentRef.setInput('etiqueta', 'Saldo total');
  fixture.componentRef.setInput('cifra', 'COP 4.850.000');
  fixture.componentRef.setInput('ocultable', ocultable);
  fixture.detectChanges();
  return fixture;
}

const cifra = (fixture: ReturnType<typeof montar>) =>
  (fixture.nativeElement as HTMLElement).querySelector('[data-slot=cifra-destacada]')!.textContent!.trim();
const boton = (fixture: ReturnType<typeof montar>) =>
  (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-slot=alternar-cifras]');

describe('tarjeta destacada', () => {
  it('muestra la etiqueta y la cifra sobre la superficie destacada plana', () => {
    const fixture = montar();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Saldo total');
    expect(cifra(fixture)).toBe('COP 4.850.000');
    expect((fixture.nativeElement as HTMLElement).className).toContain('bg-hero');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('span.rounded-full')).toHaveLength(0);
  });

  it('lleva formas decorativas translúcidas ocultas a lectores y sin captar toques', () => {
    const formas = (montar().nativeElement as HTMLElement).querySelectorAll('[aria-hidden=true].pointer-events-none');
    expect(formas.length).toBeGreaterThanOrEqual(1);
    formas.forEach((forma) => expect(forma.className).toContain('bg-white/10'));
  });

  it('el botón oculta y vuelve a mostrar la cifra y comunica su estado', () => {
    const fixture = montar();
    expect(boton(fixture)?.getAttribute('aria-pressed')).toBe('false');
    expect(boton(fixture)?.getAttribute('aria-label')).toBe('Ocultar cifras');
    boton(fixture)!.click();
    fixture.detectChanges();
    expect(cifra(fixture)).toContain(CIFRA_OCULTA);
    expect(cifra(fixture)).not.toContain('4.850.000');
    expect(boton(fixture)?.getAttribute('aria-pressed')).toBe('true');
    expect(boton(fixture)?.getAttribute('aria-label')).toBe('Mostrar cifras');
    boton(fixture)!.click();
    fixture.detectChanges();
    expect(cifra(fixture)).toBe('COP 4.850.000');
  });

  it('sin ocultable no ofrece el botón', () => {
    expect(boton(montar(false))).toBeNull();
  });

  it('el objetivo táctil del botón mide 44px', () => {
    expect(boton(montar())?.className).toContain('size-11');
  });
});
