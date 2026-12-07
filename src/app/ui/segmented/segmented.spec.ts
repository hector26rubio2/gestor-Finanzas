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

  it('con estilo acento rellena la activa con el acento sin forma de pastilla', () => {
    const raiz = montar('acento').nativeElement as HTMLElement;
    expect(raiz.querySelector('[role=tablist]')?.className).toContain('rounded-lg');
    expect(raiz.querySelector('[role=tablist]')?.className).not.toContain('rounded-full');
    expect(raiz.querySelector('[role=tab]')?.className).toContain('data-active:bg-primary');
  });

  it('el estilo neutro conserva el aspecto previo', () => {
    const raiz = montar().nativeElement as HTMLElement;
    expect(raiz.querySelector('[role=tab]')?.className).not.toContain('data-active:bg-primary');
  });

  it('emite el cambio al elegir otra pestaña', () => {
    const fixture = montar();
    const elegidos: string[] = [];
    fixture.componentInstance.valueChange.subscribe((valor) => elegidos.push(valor));
    (fixture.nativeElement.querySelectorAll('[role=tab]')[1] as HTMLElement).click();
    fixture.detectChanges();
    expect(elegidos).toEqual(['deben']);
  });
});
