import { describe, expect, it } from 'vitest';
import { masOpcionesAbiertas } from './mas-opciones';

const predeterminado = { person: '', recurring: 'false', installmentTotal: 1 };

describe('masOpcionesAbiertas', () => {
  it('cerrado con los valores predeterminados', () => {
    expect(masOpcionesAbiertas(predeterminado, {})).toBe(false);
  });

  it('abre si hay responsable, recurrencia o cuotas', () => {
    expect(masOpcionesAbiertas({ ...predeterminado, person: 'Ana' }, {})).toBe(true);
    expect(masOpcionesAbiertas({ ...predeterminado, recurring: 'true' }, {})).toBe(true);
    expect(masOpcionesAbiertas({ ...predeterminado, installmentTotal: 6 }, {})).toBe(true);
  });

  it('abre si un campo avanzado tiene error y no por errores de otros campos', () => {
    expect(masOpcionesAbiertas(predeterminado, { installmentTotal: 'mal' })).toBe(true);
    expect(masOpcionesAbiertas(predeterminado, { amount: 'mal' })).toBe(false);
  });
});
