import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { FechaConChipsComponent } from './fecha-con-chips';

@Component({
  imports: [FechaConChipsComponent],
  template: `<fin-fecha-con-chips
    etiqueta="Fecha"
    hoy="2026-12-11"
    [valor]="valor()"
    [error]="error()"
    (elegida)="valor.set($event)"
  />`,
})
class Anfitrion {
  readonly valor = signal('2026-12-11');
  readonly error = signal('');
}

async function montar(valor = '2026-12-11') {
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.componentInstance.valor.set(valor);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

const chips = (fixture: { nativeElement: HTMLElement }) => [
  ...fixture.nativeElement.querySelectorAll<HTMLButtonElement>('[data-slot="chip-filtro"]'),
];

describe('fin-fecha-con-chips', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('marca «Hoy» cuando la fecha es hoy y no muestra el selector', async () => {
    const fixture = await montar();

    const [hoy, ayer, otra] = chips(fixture);
    expect(hoy.getAttribute('aria-pressed')).toBe('true');
    expect(ayer.getAttribute('aria-pressed')).toBe('false');
    expect(otra.getAttribute('aria-pressed')).toBe('false');
    expect(fixture.nativeElement.querySelector('fin-date-field')).toBeNull();
  });

  it('«Ayer» emite la fecha de ayer', async () => {
    const fixture = await montar();

    chips(fixture)[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.valor()).toBe('2026-12-10');
  });

  it('«Otra fecha» muestra el selector y una fecha lejana la deja activa al abrir', async () => {
    const fixture = await montar();

    chips(fixture)[2].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('fin-date-field')).not.toBeNull();

    const otro = await montar('2026-10-29');
    expect(chips(otro)[2].getAttribute('aria-pressed')).toBe('true');
    expect(otro.nativeElement.querySelector('fin-date-field')).not.toBeNull();
  });

  it('muestra el error con rol alert y los chips miden 44 px como mínimo', async () => {
    const fixture = await montar();
    fixture.componentInstance.error.set('La fecha es obligatoria');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('obligatoria');
    expect(chips(fixture).every((chip) => chip.className.includes('min-h-11'))).toBe(true);
  });
});
