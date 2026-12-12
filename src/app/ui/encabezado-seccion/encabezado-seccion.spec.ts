import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { EncabezadoSeccionComponent } from './encabezado-seccion';

@Component({
  imports: [EncabezadoSeccionComponent],
  template: `<fin-encabezado-seccion
    titulo="Movimientos recientes"
    [nivel]="nivel()"
    [accion]="accion()"
    [enlace]="enlace()"
    [consulta]="consulta()"
    (accionPulsada)="veces.set(veces() + 1)"
  />`,
})
class Anfitrion {
  nivel = signal<2 | 3>(2);
  accion = signal<string | undefined>('Ver todos');
  enlace = signal<string | undefined>(undefined);
  consulta = signal<Record<string, string> | undefined>(undefined);
  veces = signal(0);
}

function montar() {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  return fixture;
}

const raiz = (f: ReturnType<typeof montar>) => f.nativeElement as HTMLElement;

describe('encabezado de sección', () => {
  it('muestra el título como h2 por defecto y como h3 con nivel 3', () => {
    const fixture = montar();
    expect(raiz(fixture).querySelector('h2')?.textContent?.trim()).toBe('Movimientos recientes');
    fixture.componentInstance.nivel.set(3);
    fixture.detectChanges();
    expect(raiz(fixture).querySelector('h3')?.textContent?.trim()).toBe('Movimientos recientes');
    expect(raiz(fixture).querySelector('h2')).toBeNull();
  });

  it('sin acción solo muestra el título', () => {
    const fixture = montar();
    fixture.componentInstance.accion.set(undefined);
    fixture.detectChanges();
    expect(raiz(fixture).querySelector('button, a')).toBeNull();
  });

  it('con acción sin enlace es un botón de 44 px que emite al pulsarse', () => {
    const fixture = montar();
    const boton = raiz(fixture).querySelector<HTMLButtonElement>('button[data-slot=accion-de-seccion]')!;
    expect(boton.textContent).toContain('Ver todos');
    expect(boton.className).toContain('min-h-11');
    expect(boton.className).toContain('text-primary');
    boton.click();
    expect(fixture.componentInstance.veces()).toBe(1);
  });

  it('con enlace es un anchor con la ruta', () => {
    const fixture = montar();
    fixture.componentInstance.enlace.set('/movements');
    fixture.detectChanges();
    const enlace = raiz(fixture).querySelector<HTMLAnchorElement>('a[data-slot=accion-de-seccion]')!;
    expect(enlace.getAttribute('href')).toBe('/movements');
    expect(enlace.className).toContain('min-h-11');
    expect(raiz(fixture).querySelector('button')).toBeNull();
  });

  it('con consulta agrega los parámetros al href', () => {
    const fixture = montar();
    fixture.componentInstance.enlace.set('/movements');
    fixture.componentInstance.consulta.set({ desde: '2026-12-01', hasta: '2026-12-31' });
    fixture.detectChanges();
    const enlace = raiz(fixture).querySelector<HTMLAnchorElement>('a[data-slot=accion-de-seccion]')!;
    expect(enlace.getAttribute('href')).toBe('/movements?desde=2026-12-01&hasta=2026-12-31');
  });
});
