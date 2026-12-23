import { describe, expect, it } from 'vitest';
import { etiquetaDeInstrumento, presentacionDeInstrumento } from './instrumento-de-inversion';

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

describe('etiquetaDeInstrumento', () => {
  const t = (clave: string) => clave;
  it.each([
    ['CDT', 'cdt'],
    ['cdt', 'cdt'],
    ['stock', 'stock'],
    ['ACCIONES', 'stock'],
    ['fund', 'fund'],
    ['Fondo', 'fund'],
  ])('traduce la variante %s sin cambiar el instrumento guardado', (tipo, clave) =>
    expect(etiquetaDeInstrumento(tipo, t)).toBe('form.management.instrument.' + clave),
  );
  it('conserva ETF y tipos personalizados sin confundirlos con una familia genérica', () => {
    expect(etiquetaDeInstrumento('ETF', t)).toBe('ETF');
    expect(etiquetaDeInstrumento('CDT a 360 días', t)).toBe('CDT a 360 días');
  });
});
