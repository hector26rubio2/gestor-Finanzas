import { describe, expect, it } from 'vitest';
import { type EntradaDeChips, chipsDeFiltros } from './chips-de-filtros';

const entrada = (parcial: Partial<EntradaDeChips> = {}): EntradaDeChips => ({
  preset: 'last6',
  presets: [
    { value: 'last6', label: 'Últimos 6 meses' },
    { value: 'custom', label: 'Rango personalizado' },
  ],
  etiquetaDelRango: '1 jun 2026 – 30 nov 2026',
  cuenta: 'all',
  cuentas: [
    { value: 'all', label: 'Todas las cuentas' },
    { value: 'a1', label: 'Banco' },
  ],
  categoria: 'all',
  categorias: [
    { value: 'all', label: 'Todas las categorías' },
    { value: 'Mercado', label: 'Mercado' },
  ],
  flujo: 'all',
  flujos: [
    { value: 'all', label: 'Entra y sale' },
    { value: 'out', label: 'Sale' },
  ],
  ...parcial,
});

describe('chipsDeFiltros', () => {
  it('resume periodo, cuenta, categoría y flujo en ese orden', () => {
    expect(chipsDeFiltros(entrada()).map((chip) => chip.etiqueta)).toEqual([
      'Últimos 6 meses',
      'Todas las cuentas',
      'Todas las categorías',
      'Entra y sale',
    ]);
  });

  it('marca activos solo los filtros distintos de «todo»; el periodo siempre', () => {
    const chips = chipsDeFiltros(entrada({ cuenta: 'a1', flujo: 'out' }));
    expect(chips.map((chip) => chip.activo)).toEqual([true, true, false, true]);
  });

  it('con rango personalizado el chip de periodo muestra las fechas', () => {
    expect(chipsDeFiltros(entrada({ preset: 'custom' }))[0].etiqueta).toBe('1 jun 2026 – 30 nov 2026');
  });
});
