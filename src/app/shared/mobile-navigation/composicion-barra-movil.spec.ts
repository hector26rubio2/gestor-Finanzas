import { describe, expect, it } from 'vitest';
import { ACCESOS_DE_LA_BARRA, composicionBarraMovil } from './composicion-barra-movil';

const seccion = (path: string) => ({ path, icon: path });
const TODAS = [
  'dashboard',
  'movements',
  'calendar',
  'accounts',
  'people',
  'portfolio',
  'planning',
  'reports',
  'notifications',
  'admin',
  'settings',
].map(seccion);

describe('composición de la barra móvil', () => {
  it('con todos los permisos fija Inicio, Movimientos y Cuentas y manda el resto a Más', () => {
    const { accesos, resto } = composicionBarraMovil(TODAS);
    expect(accesos.map((s) => s.path)).toEqual(['dashboard', 'movements', 'accounts']);
    expect(resto.map((s) => s.path)).toEqual([
      'calendar',
      'people',
      'portfolio',
      'planning',
      'reports',
      'notifications',
      'admin',
      'settings',
    ]);
  });

  it('Calendario vive en Más', () => {
    expect(composicionBarraMovil(TODAS).resto.map((s) => s.path)).toContain('calendar');
  });

  it('no muestra accesos cuyo permiso falta', () => {
    const { accesos, resto } = composicionBarraMovil(TODAS.filter((s) => s.path !== 'movements'));
    expect(accesos.map((s) => s.path)).toEqual(['dashboard', 'accounts']);
    expect(resto.map((s) => s.path)).not.toContain('movements');
  });

  it('una persona sin ninguno de los tres accesos ve todo en Más', () => {
    const { accesos, resto } = composicionBarraMovil([seccion('reports'), seccion('settings')]);
    expect(accesos).toEqual([]);
    expect(resto.map((s) => s.path)).toEqual(['reports', 'settings']);
  });

  it('no repite secciones entre la barra y Más', () => {
    const { accesos, resto } = composicionBarraMovil(TODAS);
    const rutas = [...accesos, ...resto].map((s) => s.path);
    expect(new Set(rutas).size).toBe(TODAS.length);
  });

  it('sin secciones permitidas no hay nada que mostrar', () => {
    expect(composicionBarraMovil([])).toEqual({ accesos: [], resto: [] });
  });

  it('los accesos fijos son tres para dejar el cuarto lugar a Más', () => {
    expect(ACCESOS_DE_LA_BARRA).toHaveLength(3);
  });
});
