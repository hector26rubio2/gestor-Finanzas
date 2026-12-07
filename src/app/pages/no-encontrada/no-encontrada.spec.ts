import type { Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Location } from '@angular/common';
import { describe, expect, it, vi } from 'vitest';
import { pruebaRender } from '@testing/prueba-render';
import { NoEncontradaComponent } from './no-encontrada';

function montar() {
  const volver = vi.fn();
  const resultado = pruebaRender(NoEncontradaComponent, {
    providers: [provideRouter([]) as unknown as Provider, { provide: Location, useValue: { back: volver } }],
  });
  resultado.cambios();
  return { ...resultado, volver };
}

describe('Página no encontrada', () => {
  it('muestra icono, título, texto, botón primario y enlace Volver, alineada arriba', () => {
    const { fixture } = montar();
    const raiz = fixture.nativeElement as HTMLElement;

    expect(raiz.querySelector('fin-icon')).not.toBeNull();
    expect(raiz.querySelector('h1')?.textContent).toContain('Página no encontrada');
    expect(raiz.querySelector('a[href="/dashboard"]')).not.toBeNull();
    expect(raiz.className).toContain('rounded-card');
    expect(raiz.className).not.toContain('my-12');
  });

  it('Volver regresa en el historial', () => {
    const { fixture, volver } = montar();
    const boton = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;

    boton.click();

    expect(volver).toHaveBeenCalledOnce();
  });
});
