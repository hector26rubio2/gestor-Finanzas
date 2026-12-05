import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LogoDeArranqueComponent } from './logo-de-arranque';

describe('logo de arranque', () => {
  it('dibuja el mismo tablero de cuatro bloques que el icono del panel, oculto para lectores', () => {
    const fixture = TestBed.createComponent(LogoDeArranqueComponent);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.getAttribute('aria-hidden')).toBe('true');
    expect(raiz.querySelectorAll('svg rect')).toHaveLength(4);
    expect(raiz.querySelector('svg')?.getAttribute('stroke-width')).toBe('1.75');
  });
});
