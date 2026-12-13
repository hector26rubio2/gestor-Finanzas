import { describe, expect, it } from 'vitest';
import { accionesDeTarjeta } from './acciones-de-tarjeta';

const ids = (entrada: Parameters<typeof accionesDeTarjeta>[0]) => accionesDeTarjeta(entrada).map((i) => i.accion);

describe('accionesDeTarjeta', () => {
  const base = { primera: false, ultima: false, hayTabla: false, enTabla: false };

  it('reúne todas las acciones de la tarjeta en un solo menú', () => {
    expect(ids(base)).toEqual(['subir', 'bajar', 'ancho', 'tipo', 'editar', 'duplicar', 'descargar', 'quitar']);
  });

  it('deshabilita subir en la primera y bajar en la última', () => {
    const lista = accionesDeTarjeta({ ...base, primera: true, ultima: true });
    expect(lista.find((i) => i.accion === 'subir')?.deshabilitada).toBe(true);
    expect(lista.find((i) => i.accion === 'bajar')?.deshabilitada).toBe(true);
  });

  it('ofrece ver como tabla solo si hay tabla y vuelve a la gráfica desde la tabla', () => {
    expect(ids({ ...base, hayTabla: true })).toContain('tabla');
    expect(ids({ ...base, hayTabla: true, enTabla: true })).toContain('grafica');
    expect(ids({ ...base, hayTabla: true, enTabla: true })).not.toContain('descargar');
    expect(ids(base)).not.toContain('tabla');
  });
});
