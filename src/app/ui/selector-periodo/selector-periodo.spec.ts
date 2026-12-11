import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { Dispositivo, Pantalla } from '@ui/pantalla';
import { SeleccionDePeriodo, SelectorPeriodoComponent } from './index';

@Component({
  imports: [SelectorPeriodoComponent],
  template: `<fin-selector-periodo
    [(seleccion)]="seleccion"
    [conFlechas]="conFlechas()"
    [sinPeriodo]="sinPeriodo()"
  />`,
})
class Anfitrion {
  readonly seleccion = signal<SeleccionDePeriodo>({ granularidad: 'mes', desde: '2026-12-01', hasta: '2026-12-31' });
  readonly conFlechas = signal(false);
  readonly sinPeriodo = signal(false);
}

async function montar(dispositivo: Dispositivo = 'movil', conFlechas = false) {
  TestBed.configureTestingModule({
    providers: [{ provide: Pantalla, useValue: { dispositivo: signal(dispositivo) } }],
  });
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.componentInstance.conFlechas.set(conFlechas);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

async function asentar(fixture: { detectChanges: () => void; whenStable: () => Promise<unknown> }) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

const chip = () => document.body.querySelector<HTMLButtonElement>('[data-slot=selector-periodo-chip]')!;
const hoja = () => document.body.querySelector<HTMLElement>('[data-slot=hoja-contenido]');
const popover = () => document.body.querySelector<HTMLElement>('[data-slot=popover-content]');
const pestanas = () => [...document.body.querySelectorAll<HTMLElement>('[role=tab]')];

describe('fin-selector-periodo', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    document.body.querySelectorAll('.cdk-overlay-container *').forEach((nodo) => nodo.remove());
  });

  it('muestra un solo chip con el periodo legible', async () => {
    await montar();
    expect(chip().textContent).toContain('Dic 2026');
    expect(chip().getAttribute('aria-haspopup')).toBe('dialog');
    expect(chip().getAttribute('aria-label')).toContain('Dic 2026');
    expect(chip().className).toContain('h-11');
  });

  it('sin periodo el chip dice Todo y no el rango largo de fechas', async () => {
    const fixture = await montar();
    fixture.componentInstance.seleccion.set({ granularidad: 'rango', desde: '2025-12-05', hasta: '2026-12-05' });
    fixture.componentInstance.sinPeriodo.set(true);
    await asentar(fixture);
    expect(chip().textContent?.trim()).toBe('Todo');
    expect(chip().getAttribute('aria-label')).toContain('Todo');
    fixture.componentInstance.sinPeriodo.set(false);
    await asentar(fixture);
    expect(chip().textContent).toContain('5 dic 2025 – 5 dic 2026');
  });

  it('sin flechas no pinta anterior ni siguiente', async () => {
    await montar();
    expect(document.body.querySelector('[data-slot=selector-periodo-anterior]')).toBeNull();
    expect(document.body.querySelector('[data-slot=selector-periodo-siguiente]')).toBeNull();
  });

  it('con flechas mueven el periodo por su granularidad', async () => {
    const fixture = await montar('movil', true);
    const anterior = document.body.querySelector<HTMLButtonElement>('[data-slot=selector-periodo-anterior]')!;
    const siguiente = document.body.querySelector<HTMLButtonElement>('[data-slot=selector-periodo-siguiente]')!;
    expect(anterior.getAttribute('aria-label')).toBe('Periodo anterior');
    siguiente.click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion()).toEqual({
      granularidad: 'mes',
      desde: '2027-01-01',
      hasta: '2027-01-31',
    });
    anterior.click();
    anterior.click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion().desde).toBe('2026-11-01');
    expect(chip().textContent).toContain('Nov 2026');
  });

  it('en móvil abre una hoja con las cinco granularidades', async () => {
    const fixture = await montar('movil');
    expect(hoja()).toBeNull();
    chip().click();
    await asentar(fixture);
    expect(hoja()).not.toBeNull();
    expect(popover()).toBeNull();
    expect(pestanas().map((p) => p.textContent?.trim())).toEqual(['Día', 'Semana', 'Mes', 'Año', 'Rango']);
  });

  it.each<Dispositivo>(['tableta', 'escritorio', 'ultra'])('en %s abre un popover anclado', async (dispositivo) => {
    const fixture = await montar(dispositivo);
    chip().click();
    await asentar(fixture);
    expect(popover()).not.toBeNull();
    expect(hoja()).toBeNull();
    expect(pestanas()).toHaveLength(5);
  });

  it('elegir Año cambia la granularidad a año completo', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    pestanas()[3].click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion()).toEqual({
      granularidad: 'anio',
      desde: '2026-01-01',
      hasta: '2026-12-31',
    });
    expect(chip().textContent).toContain('2026');
  });

  it('elegir Rango conserva las fechas y muestra dos campos de fecha', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    pestanas()[4].click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion()).toEqual({
      granularidad: 'rango',
      desde: '2026-12-01',
      hasta: '2026-12-31',
    });
    expect(document.body.querySelectorAll('fin-date-field')).toHaveLength(2);
  });

  it('en mes se elige otro mes de una cuadrícula', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    const meses = [...document.body.querySelectorAll<HTMLButtonElement>('[data-slot=selector-periodo-mes]')];
    expect(meses).toHaveLength(12);
    expect(meses[11].getAttribute('aria-pressed')).toBe('true');
    meses[2].click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion()).toEqual({
      granularidad: 'mes',
      desde: '2026-03-01',
      hasta: '2026-03-31',
    });
  });

  it('el paso de año mueve el año de un mes', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    document.body.querySelector<HTMLButtonElement>('[data-slot=selector-periodo-anio-siguiente]')!.click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion().desde).toBe('2027-12-01');
  });

  it('en móvil, tocar un mes aplica y cierra la hoja sin botón Listo', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    expect(document.body.querySelector('[data-slot=selector-periodo-listo]')).toBeNull();
    document.body.querySelectorAll<HTMLButtonElement>('[data-slot=selector-periodo-mes]')[4].click();
    await asentar(fixture);
    expect(fixture.componentInstance.seleccion().desde).toBe('2026-05-01');
    expect(hoja()).toBeNull();
  });

  it('en móvil, año, semana y rango conservan Listo', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    for (const indice of [1, 3, 4]) {
      pestanas()[indice].click();
      await asentar(fixture);
      expect(document.body.querySelector('[data-slot=selector-periodo-listo]')).not.toBeNull();
    }
  });

  it('Listo cierra el panel en modo rango', async () => {
    const fixture = await montar('movil');
    chip().click();
    await asentar(fixture);
    pestanas()[4].click();
    await asentar(fixture);
    document.body.querySelector<HTMLButtonElement>('[data-slot=selector-periodo-listo]')!.click();
    await asentar(fixture);
    expect(hoja()).toBeNull();
  });

  it('fuera de móvil, tocar un mes no cierra el popover y Listo sigue', async () => {
    const fixture = await montar('escritorio');
    chip().click();
    await asentar(fixture);
    document.body.querySelectorAll<HTMLButtonElement>('[data-slot=selector-periodo-mes]')[4].click();
    await asentar(fixture);
    expect(popover()).not.toBeNull();
    expect(document.body.querySelector('[data-slot=selector-periodo-listo]')).not.toBeNull();
  });
});
