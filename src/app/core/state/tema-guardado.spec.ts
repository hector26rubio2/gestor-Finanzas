import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PALETTE,
  applyStoredAppearance,
  clearAppearanceOverrides,
  paletteOverrides,
  parsePalette,
  variablesDePaleta,
  contraste,
} from './theme';

const root = document.documentElement;

describe('restaurar la apariencia guardada', () => {
  afterEach(() => {
    clearAppearanceOverrides();
    delete root.dataset['theme'];
    delete root.dataset['density'];
  });

  it('aplica tema, densidad, tipografía y toda la paleta propia', () => {
    const palette = parsePalette(
      JSON.stringify({
        accent: '#112233',
        secondary: '#445566',
        text: '#778899',
        surface: '#aabbcc',
        border: '#ddeeff',
        radius: 8,
      }),
    );

    applyStoredAppearance({ theme: 'ocean', font: "'DM Sans', system-ui, sans-serif", density: 'compact' }, palette);

    expect(root.dataset['theme']).toBe('ocean');
    expect(root.dataset['density']).toBe('compact');
    expect(root.style.getPropertyValue('--font')).toBe("'DM Sans', system-ui, sans-serif");
    expect(root.style.getPropertyValue('--accent')).toBe('#112233');
    expect(root.style.getPropertyValue('--secondary')).toBe('#445566');
    expect(root.style.getPropertyValue('--text')).toBe('#778899');
    expect(root.style.getPropertyValue('--surface')).toBe('#aabbcc');
    expect(root.style.getPropertyValue('--line')).toBe('#ddeeff');
    expect(root.style.getPropertyValue('--radius')).toBe('8px');
  });

  it('sin paleta guardada limpia lo que dejó otra sesión', () => {
    root.style.setProperty('--accent', '#ff0000');
    applyStoredAppearance({ theme: 'dark', font: 'Inter', density: 'comfortable' }, null);

    expect(root.style.getPropertyValue('--accent')).toBe('');
    expect(root.style.getPropertyValue('--font')).toBe('');
    expect(root.dataset['theme']).toBe('dark');
  });

  it('ignora colores inválidos, temas desconocidos y JSON roto', () => {
    applyStoredAppearance(
      { theme: 'emerald', font: 'Inter', density: 'x' },
      parsePalette('{"accent":"red; x:y","radius":900}'),
    );

    expect(root.style.getPropertyValue('--accent')).toBe('');
    expect(root.style.getPropertyValue('--radius')).toBe('');
    expect(root.dataset['theme']).toBeUndefined();
    expect(parsePalette('no es json')).toBeNull();
    expect(parsePalette('[1]')).toBeNull();
    expect(parsePalette(null)).toBeNull();
  });

  it('una paleta guardada con los valores por defecto no pisa el tema oscuro', () => {
    const guardada = parsePalette(
      JSON.stringify({
        name: 'Mi tema violeta',
        accent: '#6D28D9',
        primary: '#6d28d9',
        secondary: '#d97706',
        text: '#1e2130',
        surface: '#ffffff',
        border: '#e4e7ec',
        radius: 16,
      }),
    );

    applyStoredAppearance({ theme: 'dark', font: 'Inter', density: 'comfortable' }, guardada);

    expect(root.dataset['theme']).toBe('dark');
    for (const variable of ['--accent', '--secondary', '--text', '--surface', '--line', '--radius']) {
      expect(root.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('una paleta guardada con los valores de fábrica nuevos tampoco pisa el tema oscuro', () => {
    applyStoredAppearance(
      { theme: 'dark', font: 'Inter', density: 'comfortable' },
      parsePalette(JSON.stringify({ ...DEFAULT_PALETTE })),
    );

    expect(root.dataset['theme']).toBe('dark');
    for (const variable of ['--accent', '--secondary', '--text', '--surface', '--line', '--radius']) {
      expect(root.style.getPropertyValue(variable)).toBe('');
    }
  });

  it('solo se guardan los colores que la persona cambió', () => {
    const base = { ...DEFAULT_PALETTE, name: DEFAULT_PALETTE.name };
    expect(paletteOverrides(base)).toEqual({});
    expect(paletteOverrides({ ...base, surface: '#101010', radius: 8 })).toEqual({ surface: '#101010', radius: 8 });
  });

  it('elige color de texto con contraste WCAG para acentos personalizados', () => {
    for (const accent of ['#8b95fa', '#6d28d9', '#f5c842', '#17804a']) {
      const variables = variablesDePaleta({ accent, primary: accent, custom: true });
      expect(contraste(variables['--accent-contrast'], accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  describe('tema propio', () => {
    const claro = {
      custom: true,
      primary: '#6d28d9',
      secondary: '#f1f2f6',
      text: '#1e2130',
      surface: '#ffffff',
      border: '#e4e7ec',
      background: '#f7f8fb',
    };
    const grafito = {
      custom: true,
      primary: '#f59e0b',
      secondary: '#27272a',
      text: '#f4f4f5',
      surface: '#18181b',
      border: '#3f3f46',
      background: '#09090b',
    };

    for (const [nombre, paleta] of Object.entries({ claro, grafito })) {
      const fondos = [paleta.surface, paleta.background, paleta.secondary];

      it(`${nombre}: el borde de los controles llega a 3:1 aunque el borde elegido sea tenue`, () => {
        const variables = variablesDePaleta(paleta);
        expect(variables['--line']).toBe(paleta.border);
        for (const fondo of fondos) expect(contraste(variables['--control-line'], fondo)).toBeGreaterThanOrEqual(3);
      });

      it(`${nombre}: texto atenuado, peligro, advertencia y éxito se leen sobre sus fondos`, () => {
        const variables = variablesDePaleta(paleta);
        for (const token of ['--muted', '--danger', '--warning', '--success'])
          expect(variables[token]).toMatch(/^#[0-9a-f]{6}$/);
        for (const fondo of fondos) expect(contraste(variables['--muted'], fondo)).toBeGreaterThanOrEqual(4.5);
        for (const token of ['--danger', '--warning', '--success'])
          expect(contraste(variables[token], paleta.surface)).toBeGreaterThanOrEqual(4.5);
      });
    }

    it('al limpiar la paleta no quedan colores semánticos del tema propio', () => {
      applyStoredAppearance({ theme: 'dark', font: 'Inter', density: 'comfortable' }, claro);
      applyStoredAppearance({ theme: 'dark', font: 'Inter', density: 'comfortable' }, null);

      for (const variable of ['--danger', '--warning', '--success', '--control-line'])
        expect(root.style.getPropertyValue(variable)).toBe('');
    });
  });
});
