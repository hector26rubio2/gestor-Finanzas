import { describe, expect, it } from 'vitest';
import { presentacionDeInstrumento } from './instrumento-de-inversion';

describe('presentacionDeInstrumento', () => {
  it.each([
    ['CDT', 'bank'],
    ['cdt a 360 días', 'bank'],
    ['Fondo', 'layers'],
    ['Fondo de inversión', 'layers'],
    ['Acción', 'trendUp'],
    ['Acciones', 'trendUp'],
    ['ETF', 'trendUp'],
    ['Criptoactivo', 'coins'],
    ['Bitcoin', 'coins'],
    ['Inmueble', 'portfolio'],
    ['', 'portfolio'],
  ])('%s usa el icono %s', (instrumento, icono) => {
    expect(presentacionDeInstrumento(instrumento).icono).toBe(icono);
  });

  it('cada familia tiene su propio tinte', () => {
    const tintes = ['CDT', 'Fondo', 'Acción', 'Criptoactivo', 'Otro'].map((i) => presentacionDeInstrumento(i).tinte);
    expect(new Set(tintes).size).toBe(5);
  });

  it('ignora mayúsculas y tildes', () => {
    expect(presentacionDeInstrumento('ACCIÓN')).toEqual(presentacionDeInstrumento('accion'));
  });
});
