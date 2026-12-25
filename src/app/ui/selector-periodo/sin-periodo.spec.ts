import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { pantallaDe } from '@testing/pantalla-de-prueba';
import { SelectorPeriodoComponent } from './selector-periodo';

function flechas(sinPeriodo: boolean) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [pantallaDe('expandido')] });
  const fixture = TestBed.createComponent(SelectorPeriodoComponent);
  fixture.componentRef.setInput('seleccion', { granularidad: 'rango', desde: '2025-12-24', hasta: '2026-12-24' });
  fixture.componentRef.setInput('conFlechas', true);
  fixture.componentRef.setInput('sinPeriodo', sinPeriodo);
  fixture.detectChanges();
  return ['anterior', 'siguiente'].map(
    (lado) =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`[data-slot="selector-periodo-${lado}"]`)!
        .disabled,
  );
}

describe('flechas del selector de periodo', () => {
  it('con "Todo" no hay periodo anterior ni siguiente', () => {
    expect(flechas(true)).toEqual([true, true]);
  });

  it('con un periodo elegido se pueden usar', () => {
    expect(flechas(false)).toEqual([false, false]);
  });
});
