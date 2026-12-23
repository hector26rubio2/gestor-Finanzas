import { describe, expect, it } from 'vitest';
import { tipoInicial } from './tipo-inicial';

describe('tipoInicial', () => {
  it('respeta el tipo precargado', () => {
    expect(tipoInicial('income', false)).toBe('income');
  });

  it('al editar no inventa un tipo', () => {
    expect(tipoInicial('', true)).toBe('');
    expect(tipoInicial('income', true)).toBe('income');
  });

  it('en toda pantalla abre gasto', () => {
    expect(tipoInicial('', false)).toBe('expense');
  });
});
