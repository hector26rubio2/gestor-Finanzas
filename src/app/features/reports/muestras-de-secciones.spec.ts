import { describe, expect, it } from 'vitest';
import { type EntradaDeMuestras, muestrasDeSecciones } from './muestras-de-secciones';

const entrada = (parcial: Partial<EntradaDeMuestras> = {}): EntradaDeMuestras => ({
  categorias: [
    { name: 'Viajes', percent: 52 },
    { name: 'Mercado', percent: 48 },
  ],
  serie: [
    { month: 'oct', net: 100 },
    { month: 'nov', net: -250 },
  ],
  deudaTotal: 1_200,
  patrimonioNeto: 9_000,
  hallazgos: 3,
  dinero: (valor) => `$${valor}`,
  textoDeHallazgos: (cantidad) => `${cantidad} hallazgos`,
  sinDato: '—',
  ...parcial,
});

describe('muestrasDeSecciones', () => {
  it('categorías muestra la mayor con su porcentaje', () => {
    expect(muestrasDeSecciones(entrada()).categorias).toEqual({ texto: 'Viajes 52 %', tono: 'acento' });
  });

  it('tendencia muestra el último mes y el tono sigue el signo', () => {
    expect(muestrasDeSecciones(entrada()).tendencia).toEqual({ texto: 'nov $-250', tono: 'peligro' });
    expect(muestrasDeSecciones(entrada({ serie: [{ month: 'dic', net: 40 }] })).tendencia.tono).toBe('exito');
  });

  it('deuda y patrimonio muestran su cifra; la deuda alerta solo si existe', () => {
    const muestras = muestrasDeSecciones(entrada());
    expect(muestras.deuda).toEqual({ texto: '$1200', tono: 'aviso' });
    expect(muestras.patrimonio).toEqual({ texto: '$9000', tono: 'exito' });
    expect(muestrasDeSecciones(entrada({ deudaTotal: 0 })).deuda.tono).toBe('exito');
    expect(muestrasDeSecciones(entrada({ patrimonioNeto: -5 })).patrimonio.tono).toBe('peligro');
  });

  it('hallazgos cuenta los de la lista', () => {
    expect(muestrasDeSecciones(entrada()).hallazgos).toEqual({ texto: '3 hallazgos', tono: 'acento' });
  });

  it('sin datos usa el marcador neutro', () => {
    const muestras = muestrasDeSecciones(entrada({ categorias: [], serie: [] }));
    expect(muestras.categorias).toEqual({ texto: '—', tono: 'acento' });
    expect(muestras.tendencia).toEqual({ texto: '—', tono: 'acento' });
  });
});
