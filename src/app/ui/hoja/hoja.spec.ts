import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { HojaComponent } from './index';

@Component({
  imports: [HojaComponent],
  template: `
    <button id="disparador" type="button" (click)="abierta.set(true)">Abrir</button>
    <fin-hoja titulo="Filtros" subtitulo="Elige qué ver" [(abierta)]="abierta">
      <button id="dentro" type="button">Aplicar</button>
      <button id="pie" hojaPie type="button">Guardar</button>
    </fin-hoja>
  `,
})
class Anfitrion {
  readonly abierta = signal(false);
}

async function montar(abierta = true, tamano: 'compacto' | 'medio' = 'compacto') {
  TestBed.configureTestingModule({ providers: [pantallaDe(tamano)] });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.componentInstance.abierta.set(abierta);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

const contenido = () => document.body.querySelector<HTMLElement>('[data-slot=hoja-contenido]');

describe('fin-hoja', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('cerrada no pinta nada', async () => {
    await montar(false);
    expect(contenido()).toBeNull();
  });

  it('abierta es un diálogo modal inferior con título y contenido proyectado', async () => {
    await montar();
    const hoja = contenido()!;
    const dialogo = hoja.closest('[role=dialog]')!;
    expect(dialogo).not.toBeNull();
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(hoja.getAttribute('data-side')).toBe('bottom');
    expect(hoja.querySelector('h2')?.textContent).toContain('Filtros');
    expect(hoja.querySelector('header')?.getAttribute('role')).toBe('presentation');
    expect(dialogo.getAttribute('aria-labelledby')).toBeTruthy();
    expect(hoja.querySelector('#dentro')).not.toBeNull();
  });

  it('en tableta es un panel lateral derecho sin asa', async () => {
    await montar(true, 'medio');
    const hoja = contenido()!;
    expect(hoja.getAttribute('data-side')).toBe('right');
    expect(hoja.querySelector('[data-slot=hoja-asa]')).toBeNull();
    expect(hoja.style.width).toContain('30rem');
  });

  it('tiene asa y limita la altura a 90dvh con scroll interno', async () => {
    await montar();
    const hoja = contenido()!;
    expect(hoja.querySelector('[data-slot=hoja-asa]')).not.toBeNull();
    expect(hoja.className).toContain('max-h-[90dvh]');
    expect(hoja.querySelector('[data-slot=hoja-cuerpo]')?.className).toContain('overflow-y-auto');
  });

  it('muestra el subtítulo y proyecta el pie fuera del cuerpo con scroll', async () => {
    await montar();
    const hoja = contenido()!;
    expect(hoja.querySelector('[data-slot=hoja-subtitulo]')?.textContent).toContain('Elige qué ver');
    const pie = hoja.querySelector('[data-slot=hoja-pie]')!;
    expect(pie.querySelector('#pie')).not.toBeNull();
    expect(hoja.querySelector('[data-slot=hoja-cuerpo] #pie')).toBeNull();
  });

  it('el botón cerrar pone abierta en falso', async () => {
    const fixture = await montar();
    document.body.querySelector<HTMLButtonElement>('[data-slot=hoja-cerrar]')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.abierta()).toBe(false);
  });

  it('Escape cierra la hoja', async () => {
    const fixture = await montar();
    contenido()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.abierta()).toBe(false);
  });

  it('tocar fuera cierra la hoja', async () => {
    const fixture = await montar();
    document.body.querySelector<HTMLElement>('.cdk-overlay-backdrop, [data-slot=sheet-overlay]')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.abierta()).toBe(false);
  });

  it('el botón cerrar tiene área táctil de 44px y nombre accesible', async () => {
    await montar();
    const cerrar = document.body.querySelector<HTMLElement>('[data-slot=hoja-cerrar]')!;
    expect(cerrar.className).toContain('size-11');
    expect(cerrar.getAttribute('aria-label')).toBeTruthy();
  });
});
