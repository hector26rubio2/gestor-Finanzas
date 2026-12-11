import { describe, expect, it } from 'vitest';
import { chipDeFecha, fechaDeChip } from './chips-de-fecha';

describe('chips de fecha', () => {
  it('decide el chip activo según la fecha actual', () => {
    expect(chipDeFecha('2026-03-01', '2026-03-01')).toBe('hoy');
    expect(chipDeFecha('2026-02-28', '2026-03-01')).toBe('ayer');
    expect(chipDeFecha('2026-02-20', '2026-03-01')).toBe('otra');
    expect(chipDeFecha('', '2026-03-01')).toBe('otra');
  });

  it('Hoy y Ayer devuelven la fecha que ponen en el control', () => {
    expect(fechaDeChip('hoy', '2026-03-01')).toBe('2026-03-01');
    expect(fechaDeChip('ayer', '2026-03-01')).toBe('2026-02-28');
  });
});
