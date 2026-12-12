import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_DE_ARRANQUE,
  guardarPreferenciaDeArranque,
  recordarColoresDeArranque,
  retirarPantallaDeArranque,
} from './pantalla-de-arranque';

describe('preferencias de arranque', () => {
  beforeEach(() => localStorage.removeItem(CLAVE_DE_ARRANQUE));
  afterEach(() => localStorage.removeItem(CLAVE_DE_ARRANQUE));

  it('guarda el tema y el idioma por separado sin pisar el otro', () => {
    guardarPreferenciaDeArranque({ theme: 'dark' });
    guardarPreferenciaDeArranque({ locale: 'fr' });
    expect(JSON.parse(localStorage.getItem(CLAVE_DE_ARRANQUE) ?? '{}')).toEqual({ theme: 'dark', locale: 'fr' });
  });

  it('recuerda los colores efectivos del tema para pintar el arranque', () => {
    const raiz = document.documentElement.style;
    raiz.setProperty('--bg', '#0c0e0e');
    raiz.setProperty('--text', '#eef2f1');
    raiz.setProperty('--muted', '#a2acaa');
    raiz.setProperty('--accent', '#6cc7b8');
    raiz.setProperty('--line', '#2a3030');
    raiz.setProperty('color-scheme', 'dark');
    recordarColoresDeArranque();
    const guardado = JSON.parse(localStorage.getItem(CLAVE_DE_ARRANQUE) ?? '{}');
    expect(guardado.colores).toEqual({
      bg: '#0c0e0e',
      text: '#eef2f1',
      muted: '#a2acaa',
      accent: '#6cc7b8',
      line: '#2a3030',
    });
    expect(guardado.esquema).toBe('dark');
    for (const nombre of ['--bg', '--text', '--muted', '--accent', '--line', 'color-scheme'])
      raiz.removeProperty(nombre);
  });

  it('no guarda colores si el tema aún no tiene fondo ni acento', () => {
    recordarColoresDeArranque();
    expect(JSON.parse(localStorage.getItem(CLAVE_DE_ARRANQUE) ?? '{}').colores).toBeUndefined();
  });

  it('no falla si el almacenamiento no está disponible', () => {
    const espia = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(() => guardarPreferenciaDeArranque({ theme: 'light' })).not.toThrow();
    espia.mockRestore();
  });
});

describe('retirar la pantalla de arranque', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="arranque"></div><app-root></app-root>';
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('la marca como saliendo y la quita del documento tras la transición', () => {
    vi.useFakeTimers();
    retirarPantallaDeArranque();
    const pantalla = document.getElementById('arranque');
    expect(pantalla?.dataset['saliendo']).toBe('true');
    expect(pantalla?.getAttribute('aria-hidden')).toBe('true');
    vi.advanceTimersByTime(400);
    expect(document.getElementById('arranque')).toBeNull();
  });

  it('suelta los colores fijados en el arranque para que manden los del tema', () => {
    const raiz = document.documentElement.style;
    raiz.setProperty('--arr-bg', '#0d0c14');
    raiz.setProperty('--arr-accent', '#a78bfa');
    raiz.setProperty('color-scheme', 'dark');
    raiz.setProperty('--bg', '#123456');
    retirarPantallaDeArranque();
    expect(raiz.getPropertyValue('--arr-bg')).toBe('');
    expect(raiz.getPropertyValue('--arr-accent')).toBe('');
    expect(raiz.getPropertyValue('color-scheme')).toBe('');
    expect(raiz.getPropertyValue('--bg')).toBe('#123456');
    raiz.removeProperty('--bg');
  });

  it('puede llamarse sin pantalla de arranque', () => {
    document.body.innerHTML = '';
    expect(() => retirarPantallaDeArranque()).not.toThrow();
  });

  it('puede llamarse dos veces', () => {
    vi.useFakeTimers();
    retirarPantallaDeArranque();
    retirarPantallaDeArranque();
    vi.advanceTimersByTime(400);
    expect(document.getElementById('arranque')).toBeNull();
  });
});
