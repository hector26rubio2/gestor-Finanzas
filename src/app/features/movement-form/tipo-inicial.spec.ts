import { describe, expect, it } from 'vitest';
import { tipoInicial } from './tipo-inicial';

describe('tipoInicial', () => {
  it('al crear en móvil sin tipo pedido abre en gasto', () => {
    expect(tipoInicial('', false, true)).toBe('expense');
  });

  it('respeta el tipo precargado', () => {
    expect(tipoInicial('income', false, true)).toBe('income');
  });

  it('al editar no inventa un tipo', () => {
    expect(tipoInicial('', true, true)).toBe('');
    expect(tipoInicial('income', true, true)).toBe('income');
  });

  it('fuera de móvil no cambia nada', () => {
    expect(tipoInicial('', false, false)).toBe('');
  });
});
