import { describe, expect, it } from 'vitest';
import { addMonthsToIso, inicioDelDia, semanaIsoDe, fechaDeReverso, formatDateTime, todayIso } from './dates';

describe('fechas', () => {
  it('hoy se escribe con la fecha local, sin desfase de zona horaria', () => {
    expect(todayIso(new Date(2026, 8, 21, 23, 30))).toBe('2026-09-21');
  });

  it('sumar meses respeta el último día del mes', () => {
    expect(addMonthsToIso('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonthsToIso('2026-08-31', 12)).toBe('2027-08-31');
    expect(addMonthsToIso('2026-01-15', -1)).toBe('2025-12-15');
  });

  it('el formato sigue el idioma pedido', () => {
    const date = new Date(2026, 11, 31, 19, 0);
    expect(formatDateTime(date, 'es-CO')).toContain('dic');
    expect(formatDateTime(date, 'en-US')).toContain('Dec');
  });

  it('un valor vacío o inválido no rompe la vista', () => {
    expect(formatDateTime(null, 'es-CO')).toBe('');
    expect(formatDateTime('no es fecha', 'es-CO')).toBe('');
  });
});

describe('fecha de reverso', () => {
  it('usa hoy cuando el movimiento ya pasó', () => {
    expect(fechaDeReverso('2026-09-01', '2026-10-08')).toBe('2026-10-08');
  });

  it('usa la fecha del movimiento cuando está en el futuro', () => {
    expect(fechaDeReverso('2026-12-01', '2026-10-08')).toBe('2026-12-01');
  });

  it('un movimiento de hoy se revierte hoy', () => {
    expect(fechaDeReverso('2026-10-08', '2026-10-08')).toBe('2026-10-08');
  });
});

describe('semanaIsoDe', () => {
  it.each([
    ['2026-12-03', 2026, 49],
    ['2026-01-01', 2026, 1],
    ['2025-12-29', 2026, 1],
    ['2027-01-03', 2026, 53],
  ])('%s cae en el año ISO %i, semana %i', (iso, anio, semana) => {
    expect(semanaIsoDe(new Date(`${iso}T12:00:00Z`))).toEqual({ anio, semana });
  });
});

describe('inicioDelDia', () => {
  it('descarta la hora local', () => {
    expect(inicioDelDia(new Date(2026, 8, 21, 23, 30))).toBe(new Date(2026, 8, 21).getTime());
  });
});
