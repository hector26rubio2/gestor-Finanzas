import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CarruselComponent } from './carrusel';

describe('CarruselComponent', () => {
  it('las flechas miden 44 px en móvil aunque el botón base fije un tamaño menor', () => {
    const fixture = TestBed.createComponent(CarruselComponent);
    fixture.detectChanges();
    const flechas = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(flechas).toHaveLength(2);
    flechas.forEach((flecha) => {
      expect(flecha.className).toContain('max-[599.98px]:size-11');
      expect(flecha.className).toContain('max-[599.98px]:min-h-11');
      expect(flecha.className).toContain('max-[599.98px]:min-w-11');
    });
  });
});
