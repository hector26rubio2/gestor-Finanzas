import { TestBed } from '@angular/core/testing';
import type { WritableSignal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { FinEjecucionDelPlanComponent, type FilaEjecucion } from './panel-de-ejecucion-del-plan';

const fila: FilaEjecucion = {
  clave: 'abono-marzo',
  nombre: 'Tarjeta demo',
  mes: 'marzo 2027',
  estado: 'pendiente',
  previsto: 'COP 500.000',
};

async function abrir(filas: readonly FilaEjecucion[], permiso: boolean) {
  const fixture = TestBed.createComponent(FinEjecucionDelPlanComponent);
  fixture.componentRef.setInput('filas', filas);
  fixture.componentRef.setInput('puedeConfirmar', permiso);
  fixture.detectChanges();
  await fixture.whenStable();
  const textos = () =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).map((b) => b.textContent?.trim());
  return { fixture, textos };
}

describe('Panel de ejecución del plan', () => {
  it('no ofrece registrar ni vincular si la persona no tiene permiso', async () => {
    expect((await abrir([fila], false)).textos()).toEqual([]);
  });
  it('emite la acción elegida, sin iniciar ningún guardado propio', async () => {
    const { fixture, textos } = await abrir([fila], true);
    expect(textos()).toEqual(['Registrar', 'Vincular']);
    const registro = vi.fn();
    fixture.componentInstance.registrar.subscribe(registro);
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    expect(registro).toHaveBeenCalledOnce();
    expect(registro).toHaveBeenCalledWith('abono-marzo');
  });
  it('distingue confirmar una reserva y ver un movimiento ya cumplido', async () => {
    const cumplida: FilaEjecucion = {
      ...fila,
      clave: 'abril',
      estado: 'cumplida',
      movimientoId: 'm1',
      real: 'COP 480.000',
    };
    const { fixture, textos } = await abrir([{ ...fila, soloReserva: true }, cumplida], true);
    expect(textos()).toEqual(['Confirmar reserva', 'Ver movimiento']);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('COP 480.000');
  });
  it('reacomoda el mismo contenido y acciones cuando el panel es estrecho', async () => {
    const { fixture, textos } = await abrir([fila], true);
    const compacto = (fixture.componentInstance as unknown as { compacto: WritableSignal<boolean> }).compacto;
    compacto.set(true);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('table')).toBeNull();
    const item = raiz.querySelector('[data-slot=ejecucion-plan-fila]')!;
    expect(item.textContent).toContain(fila.nombre);
    expect(item.textContent).toContain(fila.mes);
    expect(item.textContent).toContain(fila.previsto);
    expect(textos()).toEqual(['Registrar', 'Vincular']);
    const vinculo = vi.fn();
    fixture.componentInstance.vincular.subscribe(vinculo);
    item.querySelector<HTMLButtonElement>('button[aria-label^="Vincular"]')?.click();
    expect(vinculo).toHaveBeenCalledWith(fila.clave);
  });
});
