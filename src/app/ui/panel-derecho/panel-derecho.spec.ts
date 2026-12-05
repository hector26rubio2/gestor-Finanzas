import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { PanelDerechoComponent, PanelSeccionComponent } from './panel-derecho';

@Component({
  imports: [PanelDerechoComponent, PanelSeccionComponent],
  template: `
    <fin-panel-derecho etiqueta="Contexto">
      <fin-panel-seccion titulo="Cuentas y tarjetas" enlace="/accounts" etiquetaDelEnlace="Ir a cuentas">
        <p>contenido</p>
      </fin-panel-seccion>
      <fin-panel-seccion titulo="Próximos pagos" />
    </fin-panel-derecho>
  `,
})
class Anfitrion {}

function montar() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('panel derecho de ultrawide', () => {
  it('es una región complementaria con nombre y solo se muestra desde ultra', () => {
    const panel = montar().querySelector('fin-panel-derecho')!;
    expect(panel.getAttribute('role')).toBe('complementary');
    expect(panel.getAttribute('aria-label')).toBe('Contexto');
    expect(panel.className).toContain('hidden');
    expect(panel.className).toContain('ultra:flex');
  });

  it('agrupa secciones con título y contenido proyectado', () => {
    const raiz = montar();
    const secciones = raiz.querySelectorAll('fin-panel-seccion');
    expect(secciones).toHaveLength(2);
    expect(secciones[0].querySelector('h2')?.textContent).toContain('Cuentas y tarjetas');
    expect(secciones[0].textContent).toContain('contenido');
  });

  it('el enlace de la sección es accesible y mide 44px', () => {
    const enlace = montar().querySelector('fin-panel-seccion a')!;
    expect(enlace.getAttribute('href')).toBe('/accounts');
    expect(enlace.getAttribute('aria-label')).toBe('Ir a cuentas');
    expect(enlace.className).toContain('size-11');
  });

  it('sin enlace no lo dibuja', () => {
    expect(montar().querySelectorAll('fin-panel-seccion')[1].querySelector('a')).toBeNull();
  });
});
