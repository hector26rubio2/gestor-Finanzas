import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AvatarInicialesComponent, iniciales, indiceDeColor } from './avatar-iniciales';

describe('avatar de iniciales', () => {
  it.each([
    ['Ana Torres', 'AT'],
    ['juan martínez pérez', 'JP'],
    ['Carolina', 'C'],
    ['  Laura   Méndez ', 'LM'],
    ['', '?'],
  ])('las iniciales de «%s» son %s', (nombre, esperado) => {
    expect(iniciales(nombre)).toBe(esperado);
  });

  it('el color es estable para un mismo nombre e ignora mayúsculas y espacios', () => {
    expect(indiceDeColor('Ana Torres')).toBe(indiceDeColor('  ana torres '));
  });

  it('el color siempre cae dentro de la paleta', () => {
    for (const nombre of ['Ana', 'Carlos Ruiz', 'Laura Méndez', 'Z', 'Ricardo Pérez']) {
      expect(indiceDeColor(nombre)).toBeGreaterThanOrEqual(0);
      expect(indiceDeColor(nombre)).toBeLessThan(4);
    }
  });

  it('se pinta con las iniciales ocultas a lectores de pantalla y tamaño elegido', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(AvatarInicialesComponent);
    fixture.componentRef.setInput('nombre', 'Ana Torres');
    fixture.componentRef.setInput('tamano', 'lg');
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.textContent?.trim()).toBe('AT');
    expect(raiz.querySelector('span')?.getAttribute('aria-hidden')).toBe('true');
    expect(raiz.className).toContain('size-12');
  });

  it('con foto la muestra en lugar de las iniciales', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(AvatarInicialesComponent);
    fixture.componentRef.setInput('nombre', 'Ana Torres');
    fixture.componentRef.setInput('foto', 'https://lh3.googleusercontent.com/a/foto');
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('img')?.getAttribute('src')).toBe('https://lh3.googleusercontent.com/a/foto');
    expect(raiz.textContent?.trim()).toBe('');
  });
});
