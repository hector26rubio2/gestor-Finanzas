import { describe, expect, it } from 'vitest';
import {
  SeleccionDePeriodo,
  aEscalaDelTablero,
  aPeriodoDeMovimientos,
  deEscalaDelTablero,
  deMovimientos,
  desplazarSeleccion,
  seleccionDeAncla,
  semanasDelMes,
  textoDelPeriodo,
} from './periodo';

const semana = (n: number) => `Semana ${n}`;
const sel = (granularidad: SeleccionDePeriodo['granularidad'], desde: string, hasta: string): SeleccionDePeriodo => ({
  granularidad,
  desde,
  hasta,
});

describe('seleccionDeAncla', () => {
  it('día', () => {
    expect(seleccionDeAncla('2026-12-05', 'dia')).toEqual(sel('dia', '2026-12-05', '2026-12-05'));
  });
  it('semana empieza en lunes', () => {
    expect(seleccionDeAncla('2026-12-05', 'semana')).toEqual(sel('semana', '2026-11-30', '2026-12-06'));
    expect(seleccionDeAncla('2026-12-06', 'semana')).toEqual(sel('semana', '2026-11-30', '2026-12-06'));
    expect(seleccionDeAncla('2026-11-30', 'semana')).toEqual(sel('semana', '2026-11-30', '2026-12-06'));
  });
  it('mes y año', () => {
    expect(seleccionDeAncla('2026-02-10', 'mes')).toEqual(sel('mes', '2026-02-01', '2026-02-28'));
    expect(seleccionDeAncla('2026-02-10', 'anio')).toEqual(sel('anio', '2026-01-01', '2026-12-31'));
  });
});

describe('textoDelPeriodo', () => {
  it('mes', () => {
    expect(textoDelPeriodo(sel('mes', '2026-12-01', '2026-12-31'), 'es', semana)).toBe('Dic 2026');
  });
  it('mes sin la preposición de variantes regionales', () => {
    expect(textoDelPeriodo(sel('mes', '2026-12-01', '2026-12-31'), 'es-MX', semana)).toBe('Dic 2026');
  });
  it('año', () => {
    expect(textoDelPeriodo(sel('anio', '2026-01-01', '2026-12-31'), 'es', semana)).toBe('2026');
  });
  it('semana', () => {
    expect(textoDelPeriodo(sel('semana', '2026-11-30', '2026-12-06'), 'es', semana)).toBe('Semana 49');
  });
  it('día', () => {
    expect(textoDelPeriodo(sel('dia', '2026-12-05', '2026-12-05'), 'es', semana)).toBe('5 dic 2026');
  });
  it('rango dentro de un mes', () => {
    expect(textoDelPeriodo(sel('rango', '2026-12-01', '2026-12-15'), 'es', semana)).toBe('1 dic – 15 dic');
  });
  it('rango entre meses', () => {
    expect(textoDelPeriodo(sel('rango', '2026-11-28', '2026-12-03'), 'es', semana)).toBe('28 nov – 3 dic');
  });
  it('rango entre años incluye los años', () => {
    const texto = textoDelPeriodo(sel('rango', '2026-12-28', '2027-01-03'), 'es', semana);
    expect(texto).toContain('2026');
    expect(texto).toContain('2027');
  });
  it('rango entre años es corto y sin «de» aunque la configuración regional los use', () => {
    expect(textoDelPeriodo(sel('rango', '2025-12-05', '2026-12-05'), 'es-CO', semana)).toBe('5 dic 2025 – 5 dic 2026');
    expect(textoDelPeriodo(sel('rango', '2025-12-05', '2026-12-05'), 'es', semana)).toBe('5 dic 2025 – 5 dic 2026');
  });
  it('rango entre meses de una región con «de» sigue siendo corto', () => {
    expect(textoDelPeriodo(sel('rango', '2026-11-28', '2026-12-03'), 'es-CO', semana)).toBe('28 nov – 3 dic');
  });
  it('rango de un solo día se muestra como día', () => {
    expect(textoDelPeriodo(sel('rango', '2026-12-05', '2026-12-05'), 'es', semana)).toBe('5 dic 2026');
  });
});

describe('desplazarSeleccion', () => {
  it('día', () => {
    expect(desplazarSeleccion(sel('dia', '2026-12-01', '2026-12-01'), -1)).toEqual(
      sel('dia', '2026-11-30', '2026-11-30'),
    );
  });
  it('semana', () => {
    expect(desplazarSeleccion(sel('semana', '2026-11-30', '2026-12-06'), 1)).toEqual(
      sel('semana', '2026-12-07', '2026-12-13'),
    );
  });
  it('mes cruza el año y respeta la longitud', () => {
    expect(desplazarSeleccion(sel('mes', '2026-12-01', '2026-12-31'), 1)).toEqual(
      sel('mes', '2027-01-01', '2027-01-31'),
    );
    expect(desplazarSeleccion(sel('mes', '2026-03-01', '2026-03-31'), -1)).toEqual(
      sel('mes', '2026-02-01', '2026-02-28'),
    );
  });
  it('año', () => {
    expect(desplazarSeleccion(sel('anio', '2026-01-01', '2026-12-31'), -1)).toEqual(
      sel('anio', '2025-01-01', '2025-12-31'),
    );
  });
  it('rango salta su propia longitud', () => {
    expect(desplazarSeleccion(sel('rango', '2026-12-01', '2026-12-15'), 1)).toEqual(
      sel('rango', '2026-12-16', '2026-12-30'),
    );
    expect(desplazarSeleccion(sel('rango', '2026-12-01', '2026-12-15'), -1)).toEqual(
      sel('rango', '2026-11-16', '2026-11-30'),
    );
  });
});

describe('equivalencias con el tablero', () => {
  it('de selección a escala y ancla', () => {
    expect(aEscalaDelTablero(sel('mes', '2026-12-01', '2026-12-31'))).toEqual({ scale: 'month', anchor: '2026-12-01' });
    expect(aEscalaDelTablero(sel('semana', '2026-11-30', '2026-12-06'))).toEqual({
      scale: 'week',
      anchor: '2026-11-30',
    });
    expect(aEscalaDelTablero(sel('dia', '2026-12-05', '2026-12-05'))).toEqual({ scale: 'day', anchor: '2026-12-05' });
    expect(aEscalaDelTablero(sel('anio', '2026-01-01', '2026-12-31'))).toEqual({ scale: 'year', anchor: '2026-01-01' });
  });
  it('un rango no existe en el tablero', () => {
    expect(aEscalaDelTablero(sel('rango', '2026-12-01', '2026-12-15'))).toBeNull();
  });
  it('de escala y ancla a selección', () => {
    expect(deEscalaDelTablero('month', '2026-12-17')).toEqual(sel('mes', '2026-12-01', '2026-12-31'));
    expect(deEscalaDelTablero('week', '2026-12-05')).toEqual(sel('semana', '2026-11-30', '2026-12-06'));
    expect(deEscalaDelTablero('year', '2026-06-01')).toEqual(sel('anio', '2026-01-01', '2026-12-31'));
    expect(deEscalaDelTablero('day', '2026-12-05')).toEqual(sel('dia', '2026-12-05', '2026-12-05'));
  });
});

describe('equivalencias con movimientos', () => {
  it('mes y año son periodos de movimientos', () => {
    expect(aPeriodoDeMovimientos(sel('mes', '2026-12-01', '2026-12-31'))).toBe('2026-12');
    expect(aPeriodoDeMovimientos(sel('anio', '2026-01-01', '2026-12-31'))).toBe('2026');
  });
  it('día, semana y rango viajan como rango de fechas', () => {
    expect(aPeriodoDeMovimientos(sel('dia', '2026-12-05', '2026-12-05'))).toBe('2026-12-05..2026-12-05');
    expect(aPeriodoDeMovimientos(sel('semana', '2026-11-30', '2026-12-06'))).toBe('2026-11-30..2026-12-06');
    expect(aPeriodoDeMovimientos(sel('rango', '2026-12-01', '2026-12-15'))).toBe('2026-12-01..2026-12-15');
  });
  it('un rango de fechas vuelve a ser día, semana o rango', () => {
    expect(deMovimientos('2026-12-05..2026-12-05', '2026-12-05')).toEqual(sel('dia', '2026-12-05', '2026-12-05'));
    expect(deMovimientos('2026-11-30..2026-12-06', '2026-12-05')).toEqual(sel('semana', '2026-11-30', '2026-12-06'));
    expect(deMovimientos('2026-12-01..2026-12-15', '2026-12-05')).toEqual(sel('rango', '2026-12-01', '2026-12-15'));
  });
  it('de periodo de movimientos a selección', () => {
    expect(deMovimientos('2026-12', '2026-12-05')).toEqual(sel('mes', '2026-12-01', '2026-12-31'));
    expect(deMovimientos('2026', '2026-12-05')).toEqual(sel('anio', '2026-01-01', '2026-12-31'));
    expect(deMovimientos('all', '2026-12-05')).toEqual(sel('rango', '2025-12-05', '2026-12-05'));
  });
});

describe('semanasDelMes', () => {
  it('incluye las seis semanas consecutivas que tocan un mes sin recortar sus extremos', () => {
    const semanas = semanasDelMes('2023-07');
    expect(semanas).toHaveLength(6);
    expect(semanas[0]).toEqual(sel('semana', '2023-06-26', '2023-07-02'));
    expect(semanas.at(-1)).toEqual(sel('semana', '2023-07-31', '2023-08-06'));
  });
  it('mantiene completa la semana que cruza de diciembre a enero', () => {
    expect(semanasDelMes('2026-01')[0]).toEqual(sel('semana', '2025-12-29', '2026-01-04'));
  });
});
