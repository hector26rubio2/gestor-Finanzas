import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SegmentedComponent } from './segmented';

function montar(estilo?: 'neutro' | 'acento') {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(SegmentedComponent);
  fixture.componentRef.setInput('value', 'personas');
  fixture.componentRef.setInput('options', [
    { value: 'personas', label: 'Personas' },
    { value: 'deben', label: 'Me deben' },
    { value: 'debo', label: 'Debo' },
  ]);
  fixture.componentRef.setInput('ariaLabel', 'Vista');
  if (estilo) fixture.componentRef.setInput('estilo', estilo);
  fixture.detectChanges();
  return fixture;
}

describe('pestañas segmentadas', () => {
  it('muestra una pestaña por opción y marca la activa', () => {
    const raiz = montar().nativeElement as HTMLElement;
    const pestanas = [...raiz.querySelectorAll('[role=tab]')];
    expect(pestanas.map((p) => p.textContent?.trim())).toEqual(['Personas', 'Me deben', 'Debo']);
    expect(pestanas[0].getAttribute('aria-selected')).toBe('true');
    expect(raiz.querySelector('[role=tablist]')?.getAttribute('aria-label')).toBe('Vista');
  });

  it.each([undefined, 'neutro', 'acento'] as const)(
    'con estilo %s se ve igual: contenedor de tarjeta y activa primaria',
    (estilo) => {
      const raiz = montar(estilo).nativeElement as HTMLElement;
      const lista = raiz.querySelector('[role=tablist]')!;
      expect(lista.className).toContain('bg-card');
      expect(lista.className).toContain('p-1');
      expect(lista.className).not.toContain('rounded-full');
      expect(raiz.querySelector('[role=tab]')?.className).toContain('data-active:bg-primary');
    },
  );

  it('emite el cambio al elegir otra pestaña', () => {
    const fixture = montar();
    const elegidos: string[] = [];
    fixture.componentInstance.valueChange.subscribe((valor) => elegidos.push(valor));
    (fixture.nativeElement.querySelectorAll('[role=tab]')[1] as HTMLElement).click();
    fixture.detectChanges();
    expect(elegidos).toEqual(['deben']);
  });

  it('en ≥600 px usa ancho automático salvo que se pida ancho completo', () => {
    const fixture = montar();
    const lista = () => (fixture.nativeElement as HTMLElement).querySelector('[role=tablist]')!.className;
    expect(lista()).toContain('min-[600px]:w-fit');
    fixture.componentRef.setInput('anchoCompleto', true);
    fixture.detectChanges();
    expect(lista()).not.toContain('min-[600px]:w-fit');
  });

  it('ocupa el ancho en móvil y las opciones no parten línea', () => {
    const raiz = montar().nativeElement as HTMLElement;
    const lista = raiz.querySelector('[role=tablist]')!;
    expect(lista.className).toContain('w-full');
    const boton = raiz.querySelector('[role=tab]')!;
    expect(boton.className).toContain('whitespace-nowrap');
    expect(boton.className).not.toContain('whitespace-normal');
    expect(boton.querySelector('span')?.className).not.toContain('truncate');
    expect(boton.className).toContain('px-2');
    expect(lista.className).toContain('overflow-x-auto');
    expect(lista.className).toContain('overflow-y-hidden');
  });

  it('la insignia solo aparece con un número mayor que cero y el nombre contiene el texto visible', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(SegmentedComponent);
    fixture.componentRef.setInput('value', 'todas');
    fixture.componentRef.setInput('options', [
      { value: 'sin', label: 'Sin leer', insignia: 3 },
      { value: 'todas', label: 'Todas', insignia: 0 },
    ]);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const insignias = raiz.querySelectorAll('[data-slot=insignia]');
    expect(insignias).toHaveLength(1);
    expect(insignias[0].textContent?.trim()).toBe('3');
    expect(raiz.querySelectorAll('[role=tab]')[0].textContent).toContain('Sin leer');
  });
});
