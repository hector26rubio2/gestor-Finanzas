import { describe, expect, it } from 'vitest';
import { fechaCorta } from './fecha-corta';

describe('fechaCorta', () => {
  it('da día y mes abreviado en el idioma pedido', () => {
    expect(fechaCorta('2026-10-29', 'es-CO')).toMatch(/^29 (de )?oct/);
    expect(fechaCorta('2026-10-29', 'en-US')).toBe('Oct 29');
  });

  it('ignora la hora y no corre el día por zona horaria', () => {
    expect(fechaCorta('2026-10-29T23:30:00Z', 'en-US')).toBe('Oct 29');
    expect(fechaCorta('2026-01-01', 'en-US')).toBe('Jan 1');
    expect(fechaCorta('2026-01-01', 'en-US', '2-digit')).toBe('Jan 01');
  });

  it('devuelve el texto original si no es una fecha', () => {
    expect(fechaCorta('pronto', 'es-CO')).toBe('pronto');
  });
});
