import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ChipEstadoComponent, ChipFiltroComponent } from './index';

@Component({
  imports: [ChipFiltroComponent, ChipEstadoComponent],
  template: `
    <fin-chip-filtro [activo]="activo()" (pulsado)="veces.set(veces() + 1)">Todos</fin-chip-filtro>
    <fin-chip-estado [tono]="tono()">Pendiente</fin-chip-estado>
  `,
})
class Anfitrion {
  activo = signal(false);
  tono = signal<'exito' | 'aviso' | 'peligro' | 'info' | 'neutro'>('aviso');
  veces = signal(0);
}

function montar() {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  return fixture;
}

describe('chips', () => {
  it('el chip de filtro activo lleva fondo tenue y borde de acento y comunica aria-pressed', () => {
    const fixture = montar();
    const chip = () => fixture.nativeElement.querySelector('[data-slot=chip-filtro]') as HTMLButtonElement;
    expect(chip().getAttribute('aria-pressed')).toBe('false');
    expect(chip().className).toContain('bg-card');
    fixture.componentInstance.activo.set(true);
    fixture.detectChanges();
    expect(chip().getAttribute('aria-pressed')).toBe('true');
    expect(chip().className).toContain('border-primary');
    expect(chip().className).toContain('bg-accent');
    expect(chip().className).not.toContain('bg-primary');
    expect(chip().className).not.toContain('rounded-full');
  });

  it('el chip de filtro emite al pulsarse y mide al menos 44px', () => {
    const fixture = montar();
    const chip = fixture.nativeElement.querySelector('[data-slot=chip-filtro]') as HTMLButtonElement;
    chip.click();
    expect(fixture.componentInstance.veces()).toBe(1);
    expect(chip.className).toContain('min-h-11');
  });

  it.each([
    ['exito', 'bg-success-soft'],
    ['aviso', 'bg-warning-soft'],
    ['peligro', 'bg-danger-soft'],
    ['info', 'bg-info-soft'],
    ['neutro', 'bg-muted'],
  ] as const)('el chip de estado %s usa %s', (tono, clase) => {
    const fixture = montar();
    fixture.componentInstance.tono.set(tono);
    fixture.detectChanges();
    const estado = fixture.nativeElement.querySelector('[data-slot=chip-estado]') as HTMLElement;
    expect(estado.className).toContain(clase);
    expect(estado.textContent).toContain('Pendiente');
  });
});
