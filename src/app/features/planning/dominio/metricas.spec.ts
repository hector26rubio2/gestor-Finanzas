import { describe, expect, it } from 'vitest';
import { cifraDeMetrica, valorVisibleDeMetrica } from './metricas';

describe('métricas del simulador', () => {
  const compactar = (valor: number) => `C${valor / 1_000_000} M`;

  it('cifraDeMetrica guarda el monto junto al texto completo', () => {
    expect(cifraDeMetrica(2_950_000, (v) => `COP ${v}`)).toEqual({ value: 'COP 2950000', monto: 2_950_000 });
  });

  it('en compacto usa la cifra corta si la métrica es un monto', () => {
    expect(valorVisibleDeMetrica({ value: 'COP 2950000', monto: 2_950_000 }, true, compactar)).toBe('C2.95 M');
  });

  it('sin compacto deja el texto completo', () => {
    expect(valorVisibleDeMetrica({ value: 'COP 2950000', monto: 2_950_000 }, false, compactar)).toBe('COP 2950000');
  });

  it('una métrica que no es monto nunca se compacta', () => {
    expect(valorVisibleDeMetrica({ value: 'nov 27' }, true, compactar)).toBe('nov 27');
  });
});
