import { describe, expect, it } from 'vitest';
import { idDespuesDeTecla, idVigente, marcarOpciones, seccionVisible } from './movimientos-tableta-seleccion';

const ids = ['a', 'b', 'c'];

describe('idDespuesDeTecla', () => {
  it('sin selección, abajo elige el primero y arriba el último', () => {
    expect(idDespuesDeTecla(ids, null, 'ArrowDown')).toBe('a');
    expect(idDespuesDeTecla(ids, null, 'ArrowUp')).toBe('c');
  });

  it('avanza y retrocede sin salirse de los extremos', () => {
    expect(idDespuesDeTecla(ids, 'a', 'ArrowDown')).toBe('b');
    expect(idDespuesDeTecla(ids, 'c', 'ArrowDown')).toBe('c');
    expect(idDespuesDeTecla(ids, 'b', 'ArrowUp')).toBe('a');
    expect(idDespuesDeTecla(ids, 'a', 'ArrowUp')).toBe('a');
  });

  it('Home y End saltan a los extremos', () => {
    expect(idDespuesDeTecla(ids, 'b', 'Home')).toBe('a');
    expect(idDespuesDeTecla(ids, 'b', 'End')).toBe('c');
  });

  it('una selección que ya no está equivale a ninguna', () => {
    expect(idDespuesDeTecla(ids, 'x', 'ArrowDown')).toBe('a');
  });

  it('lista vacía no selecciona nada', () => {
    expect(idDespuesDeTecla([], null, 'ArrowDown')).toBeNull();
  });
});

describe('idVigente', () => {
  it('conserva el id si sigue visible y lo suelta si no', () => {
    expect(idVigente(ids, 'b')).toBe('b');
    expect(idVigente(ids, 'x')).toBeNull();
    expect(idVigente(ids, null)).toBeNull();
  });
});

describe('marcarOpciones', () => {
  it('marca solo la opción activa', () => {
    const opciones = [
      { value: 'all', label: 'Todas' },
      { value: 'x', label: 'X' },
    ];
    expect(marcarOpciones(opciones, 'x')).toEqual([
      { value: 'all', label: 'Todas', marcada: false },
      { value: 'x', label: 'X', marcada: true },
    ]);
  });
});

describe('seccionVisible', () => {
  it('con todas muestra cada sección permitida', () => {
    expect(seccionVisible('todas', 'periodo', true)).toBe(true);
    expect(seccionVisible('todas', 'cuenta', false)).toBe(true);
  });

  it('con una sección pedida oculta las demás', () => {
    expect(seccionVisible('cuenta', 'cuenta', true)).toBe(true);
    expect(seccionVisible('cuenta', 'categoria', true)).toBe(false);
  });

  it('sin periodo ni tipo los oculta aunque se pidan', () => {
    expect(seccionVisible('periodo', 'periodo', false)).toBe(false);
    expect(seccionVisible('todas', 'tipo', false)).toBe(false);
  });
});
