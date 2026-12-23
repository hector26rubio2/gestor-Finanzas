import { describe, expect, it } from 'vitest';
import { describirTema } from './tema-actual';

const nombres = (clave: string) => `n:${clave}`;
const base = { theme: 'light', custom: false, name: 'Mi tema', background: '#ffffff' };

describe('describirTema', () => {
  it('modo claro, oscuro y sistema usan su propio modo y nombre', () => {
    expect(describirTema({ ...base, theme: 'light' }, nombres)).toEqual({ nombre: 'n:light', modo: 'light' });
    expect(describirTema({ ...base, theme: 'dark' }, nombres)).toEqual({ nombre: 'n:dark', modo: 'dark' });
    expect(describirTema({ ...base, theme: 'system' }, nombres)).toEqual({ nombre: 'n:system', modo: 'system' });
  });

  it('un preset claro refleja modo claro y un preset oscuro modo oscuro', () => {
    expect(describirTema({ ...base, theme: 'sand' }, nombres)).toEqual({ nombre: 'n:sand', modo: 'light' });
    expect(describirTema({ ...base, theme: 'ocean' }, nombres)).toEqual({ nombre: 'n:ocean', modo: 'dark' });
    expect(describirTema({ ...base, theme: 'berry' }, nombres)).toEqual({ nombre: 'n:berry', modo: 'dark' });
  });

  it('un preset heredado no muestra la clave sin traducir y respeta el fondo claro de reserva', () => {
    expect(describirTema({ ...base, theme: 'emerald' }, nombres)).toEqual({ nombre: 'n:light', modo: 'light' });
  });

  it('un tema propio usa su nombre y deduce el modo del fondo', () => {
    expect(describirTema({ ...base, custom: true, background: '#10101a' }, nombres)).toEqual({
      nombre: 'Mi tema',
      modo: 'dark',
    });
    expect(describirTema({ ...base, custom: true, background: '#f6f5fb' }, nombres)).toEqual({
      nombre: 'Mi tema',
      modo: 'light',
    });
  });
});
