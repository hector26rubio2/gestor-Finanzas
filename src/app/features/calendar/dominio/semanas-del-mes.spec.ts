import { describe, expect, it } from 'vitest';
import { semanasConDiasDelMes } from './semanas-del-mes';

function rejilla(actuales: readonly boolean[]) {
  return actuales.map((current, indice) => ({ indice, current }));
}

function cuadricula(diasDeRelleno: number, diasDelMes: number) {
  return rejilla(Array.from({ length: 42 }, (_, i) => i >= diasDeRelleno && i < diasDeRelleno + diasDelMes));
}

describe('semanasConDiasDelMes', () => {
  it('un mes de cinco semanas descarta la sexta fila', () => {
    const semanas = semanasConDiasDelMes(cuadricula(1, 31));

    expect(semanas).toHaveLength(5);
    expect(semanas.every((semana) => semana.length === 7)).toBe(true);
  });

  it('un mes de seis semanas las conserva todas', () => {
    expect(semanasConDiasDelMes(cuadricula(5, 31))).toHaveLength(6);
  });

  it('un febrero que empieza en lunes ocupa cuatro semanas', () => {
    expect(semanasConDiasDelMes(cuadricula(0, 28))).toHaveLength(4);
  });

  it('descarta también la primera fila cuando no tiene días del mes', () => {
    const semanas = semanasConDiasDelMes(rejilla(Array.from({ length: 42 }, (_, i) => i >= 7 && i < 35)));

    expect(semanas).toHaveLength(4);
    expect(semanas[0][0].indice).toBe(7);
  });

  it('conserva el orden de los días dentro de cada semana', () => {
    const semanas = semanasConDiasDelMes(cuadricula(2, 30));

    expect(semanas.flat().map((dia) => dia.indice)).toEqual(Array.from({ length: semanas.length * 7 }, (_, i) => i));
  });
});
