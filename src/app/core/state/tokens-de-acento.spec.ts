import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PALETTE,
  PREFERENCES,
  aplicarPaleta,
  clearPaletteOverrides,
  contraste,
  tokensDeAcento,
  variablesDePaleta,
} from './theme';
import { TestBed } from '@angular/core/testing';

describe('tokens derivados del acento', () => {
  afterEach(() => clearPaletteOverrides());

  it('el acento por defecto es verde tinta y admite texto blanco con contraste AA', () => {
    expect(DEFAULT_PALETTE.accent.toLowerCase()).toBe('#115e59');
    expect(contraste('#ffffff', DEFAULT_PALETTE.accent)).toBeGreaterThanOrEqual(4.5);
    expect(TestBed.inject(PREFERENCES)().accent).toBe(DEFAULT_PALETTE.accent);
  });

  it.each(['#6d28d9', '#f5c842', '#17804a', '#ffffff', '#0ea5e9', '#111111'])(
    'el degradado de %s mantiene contraste AA con texto blanco en ambos extremos',
    (acento) => {
      const { '--hero-from': desde, '--hero-to': hasta } = tokensDeAcento(acento);
      expect(contraste('#ffffff', desde)).toBeGreaterThanOrEqual(4.5);
      expect(contraste('#ffffff', hasta)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('el extremo inicial del degradado es más oscuro que el final', () => {
    const { '--hero-from': desde, '--hero-to': hasta } = tokensDeAcento('#7c3aed');
    expect(contraste('#ffffff', desde)).toBeGreaterThan(contraste('#ffffff', hasta));
  });

  it('un acento ya oscuro se conserva como extremo final', () => {
    expect(tokensDeAcento('#6d28d9')['--hero-to']).toBe('#6d28d9');
  });

  it('un acento inválido no produce tokens', () => {
    expect(tokensDeAcento('rojo; x:y')).toEqual({});
  });

  it('un acento propio mueve los tokens del degradado', () => {
    const variables = variablesDePaleta({ accent: '#17804a' });
    expect(variables['--hero-from']).toBeDefined();
    expect(variables['--hero-to']).toBeDefined();
  });

  it('el acento por defecto no escribe sobrescrituras: gobiernan los tokens de la hoja de estilos', () => {
    const variables = variablesDePaleta({ accent: DEFAULT_PALETTE.accent });
    expect(variables['--hero-from']).toBeUndefined();
  });

  it('aplicar y limpiar la paleta pone y quita los tokens del degradado', () => {
    aplicarPaleta({ accent: '#17804a' });
    expect(document.documentElement.style.getPropertyValue('--hero-to')).not.toBe('');
    clearPaletteOverrides();
    expect(document.documentElement.style.getPropertyValue('--hero-to')).toBe('');
  });
});
