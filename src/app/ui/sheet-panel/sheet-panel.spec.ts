import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { Pantalla, TamanoDePantalla } from '@ui/pantalla';
import { SheetPanelComponent } from './sheet-panel';

@Component({
  imports: [SheetPanelComponent],
  template: `<fin-sheet-panel [open]="true" title="Gestionar usuario"><p>Contenido</p></fin-sheet-panel>`,
})
class Anfitrion {}

async function abrir(tamano: TamanoDePantalla) {
  TestBed.configureTestingModule({ providers: [{ provide: Pantalla, useValue: { tamano: signal(tamano) } }] });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return document.body.querySelector<HTMLElement>('[data-slot="sheet-content"]');
}

describe('fin-sheet-panel', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('en móvil sube desde abajo como hoja inferior', async () => {
    const hoja = await abrir('compacto');
    expect(hoja?.getAttribute('data-side')).toBe('bottom');
    expect(hoja?.className).toContain('rounded-t-3xl');
    expect(hoja?.style.maxHeight).toBe('90dvh');
  });

  it.each<TamanoDePantalla>(['medio', 'amplio'])('en %s sigue como panel lateral', async (tamano) => {
    const hoja = await abrir(tamano);
    expect(hoja?.getAttribute('data-side')).toBe('right');
    expect(hoja?.style.height).toBe('');
  });
});
