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
    const textos = [...raiz.querySelectorAll<HTMLElement>('span[data-slot=kpi-label], [data-slot=kpi-footer] > span')];
    expect(textos.length).toBe(2);
    for (const texto of textos) {
      expect(texto.className).toContain('line-clamp-3');
      expect(texto.className).not.toContain('truncate');
    }
  });

  it('muestra el subtítulo completo en el DOM', () => {
    expect(montar().textContent).toContain('Últimos 8 meses');
  });
  it('ancla el progreso al borde inferior y publica su valor accesible', () => {
    const fixture = TestBed.createComponent(KpiComponent);
    fixture.componentRef.setInput('hint', 'Última etiqueta debajo del valor');
    fixture.componentRef.setInput('progress', 80);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const pie = raiz.querySelector('[data-slot="kpi-footer"]');
    const progreso = raiz.querySelector('[data-slot="kpi-progress"]');
    expect(pie?.nextElementSibling).toBe(progreso);
    expect(progreso?.classList.contains('bottom-0')).toBe(true);
    expect(progreso?.getAttribute('role')).toBe('progressbar');
    expect(progreso?.getAttribute('aria-valuenow')).toBe('80');
    expect(pie?.textContent).toContain('Última etiqueta');
  });

  it('deja espacio real al trazo de la minigráfica en los cuatro bordes', () => {
    const fixture = TestBed.createComponent(KpiComponent);
    fixture.componentRef.setInput('series', [0, 15, 2]);
    fixture.detectChanges();
    expect(fixture.componentInstance.chispaOption().grid).toEqual({ top: 4, right: 2, bottom: 3, left: 2 });
  });
});
