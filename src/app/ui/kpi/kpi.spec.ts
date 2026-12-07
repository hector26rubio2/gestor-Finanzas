import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { KpiComponent } from './kpi';

function montar() {
  const fixture = TestBed.createComponent(KpiComponent);
  fixture.componentRef.setInput('label', 'Balance del periodo');
  fixture.componentRef.setInput('value', 'COP 0');
  fixture.componentRef.setInput('hint', '1 de dic de 2026 – 31 de dic de 2026 · Últimos 8 meses');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('KpiComponent', () => {
  it('permite tres líneas en título y subtítulo en lugar de cortarlos con puntos suspensivos', () => {
    const raiz = montar();
    const textos = [...raiz.querySelectorAll<HTMLElement>('span[title]')];
    expect(textos.length).toBe(2);
    for (const texto of textos) {
      expect(texto.className).toContain('line-clamp-3');
      expect(texto.className).not.toContain('truncate');
    }
  });

  it('muestra el subtítulo completo en el DOM', () => {
    expect(montar().textContent).toContain('Últimos 8 meses');
  });
});
