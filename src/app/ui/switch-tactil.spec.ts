import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { HlmSwitch } from '@spartan-ng/helm/switch';

@Component({
  imports: [HlmSwitch],
  template: `<hlm-switch aria-label="Activo" />`,
})
class Anfitrion {}

describe('interruptor en pantallas táctiles', () => {
  it('reserva a los lados el espacio de su zona táctil para que una celda no la recorte', () => {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.detectChanges();

    const interruptor = (fixture.nativeElement as HTMLElement).querySelector('[role=switch]')!;

    expect(interruptor.classList).toContain('pointer-coarse:after:-inset-x-1');
    expect(interruptor.classList).toContain('pointer-coarse:mx-1');
  });
});
