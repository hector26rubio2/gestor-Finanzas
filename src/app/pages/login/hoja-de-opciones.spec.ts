import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { afterEach, describe, expect, it } from 'vitest';
import { HojaDeOpcionesComponent } from './hoja-de-opciones';

@Component({
  imports: [HojaDeOpcionesComponent],
  template: `
    <app-hoja-de-opciones
      titulo="Tema"
      [opciones]="opciones"
      [valor]="valor()"
      [previsualizar]="true"
      [(abierta)]="abierta"
      (elegida)="valor.set($event)"
    />
  `,
})
class Anfitrion {
  readonly abierta = signal(true);
  readonly valor = signal('system');
  readonly opciones = [
    { value: 'system', label: 'Igual que el sistema' },
    { value: 'light', label: 'Luz editorial' },
    { value: 'dark', label: 'Noche índigo' },
  ];
}

describe('Selector de Tema en Acceso móvil', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('expone un grupo radio nativo, cambia el tema sin cerrar por teclado y confirma con Enter', async () => {
    TestBed.configureTestingModule({ providers: [pantallaDe('compacto')] });
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const grupo = document.body.querySelector<HTMLFieldSetElement>('[data-slot=hoja-contenido] fieldset')!;
    const radios = Array.from(grupo.querySelectorAll<HTMLInputElement>('input[type=radio]'));
    expect(grupo.querySelector('legend')?.textContent?.trim()).toBe('Tema');
    expect(radios.map((radio) => radio.name)).toEqual(Array(3).fill('tema-de-acceso'));
    expect(radios.find((radio) => radio.checked)?.value).toBe('system');
    expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
    expect(radios[2].labels?.[0].textContent?.trim()).toBe('Noche índigo');

    radios[2].checked = true;
    radios[2].dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.valor()).toBe('dark');
    expect(radios.map((radio) => radio.tabIndex)).toEqual([-1, -1, 0]);
    expect(fixture.componentInstance.abierta()).toBe(true);

    radios[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.abierta()).toBe(false);
    expect(fixture.componentInstance.valor()).toBe('dark');
  });
});
