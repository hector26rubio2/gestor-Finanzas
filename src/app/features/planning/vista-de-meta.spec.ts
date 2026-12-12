import { describe, expect, it } from 'vitest';
import { vistaDeMeta } from './vista-de-meta';

describe('vistaDeMeta', () => {
  it('calcula porcentaje y lo que falta', () => {
    const vista = vistaDeMeta({ actual: 250, total: 1000, fechaObjetivo: null, locale: 'es-CO' });
    expect(vista).toMatchObject({ definida: true, completa: false, porcentaje: 25, faltan: 750, fecha: null });
  });

  it('con objetivo 0 queda sin definir y sin porcentaje', () => {
    const vista = vistaDeMeta({ actual: 500, total: 0, fechaObjetivo: '2027-11-30', locale: 'es-CO' });
    expect(vista).toMatchObject({ definida: false, completa: false, porcentaje: 0, faltan: 0, fecha: null });
  });

  it('al superar el objetivo marca completa y no pide más', () => {
    const vista = vistaDeMeta({ actual: 1200, total: 1000, fechaObjetivo: null, locale: 'es-CO' });
    expect(vista).toMatchObject({ definida: true, completa: true, porcentaje: 100, faltan: 0 });
  });

  it('da formato mes y año a la fecha objetivo', () => {
    const vista = vistaDeMeta({ actual: 0, total: 1000, fechaObjetivo: '2027-11-30', locale: 'es-CO' });
    expect(vista.fecha).toMatch(/nov.*2027/i);
  });

  it('ignora una fecha inválida', () => {
    const vista = vistaDeMeta({ actual: 0, total: 1000, fechaObjetivo: 'ayer', locale: 'es-CO' });
    expect(vista.fecha).toBeNull();
  });
});
