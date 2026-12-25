import { fechaDeRegistroLocal, puntualidadDeRegistro, type MovimientoParaPuntualidad } from './puntualidad-de-registro';

const hoy = '2026-12-19';
function sueldo(extra: Partial<MovimientoParaPuntualidad> = {}): MovimientoParaPuntualidad {
  return {
    id: 'm1',
    recurrenceId: 'sueldo',
    description: 'Sueldo (demo)',
    date: '2026-12-10',
    registradoEl: '2026-12-14T04:30:00Z',
    status: 'confirmed',
    ...extra,
  };
}

const materializadas = [{ id: 'sueldo', materializedOccurrences: ['2026-12-10'] }];
const recurrente = { id: 'sueldo', name: 'Sueldo (demo)' };

describe('fecha del asiento en la zona del equipo', () => {
  it('distingue el minuto anterior y el límite de medianoche; no toma el día UTC del texto', () => {
    expect(fechaDeRegistroLocal('2027-01-01T04:59:59.123456Z', 'America/Bogota')).toBe('2026-12-31');
    expect(fechaDeRegistroLocal('2027-01-01T04:59:59.123456Z', 'Europe/Madrid')).toBe('2027-01-01');
    expect(fechaDeRegistroLocal('2027-01-01T05:00:00Z', 'America/Bogota')).toBe('2027-01-01');
    expect(fechaDeRegistroLocal('2027-01-01T00:30:00-05:00', 'America/Bogota')).toBe('2027-01-01');
  });

  it('no interpreta timestamp sin zona, fecha inválida o sello ausente', () => {
    expect(fechaDeRegistroLocal(undefined, 'America/Bogota')).toBeNull();
    expect(fechaDeRegistroLocal('2026-12-14', 'America/Bogota')).toBeNull();
    expect(fechaDeRegistroLocal('2026-12-14T00:30:00', 'America/Bogota')).toBeNull();
    expect(fechaDeRegistroLocal('2026-02-30T00:30:00Z', 'America/Bogota')).toBeNull();
    expect(fechaDeRegistroLocal('2026-12-14T24:00:00Z', 'America/Bogota')).toBeNull();
  });
});

describe('puntualidadDeRegistro', () => {
  it('distingue el sueldo programado el 10 del asiento del 13, sin declarar cuándo se recibió', () => {
    expect(puntualidadDeRegistro([sueldo()], { materializadas }, hoy, 'America/Bogota').registradas[0]).toEqual({
      movimientoId: 'm1',
      recurrenciaId: 'sueldo',
      descripcion: 'Sueldo (demo)',
      fechaEfectiva: '2026-12-10',
      fechaEsperada: '2026-12-10',
      fechaDeRegistro: '2026-12-13',
      fechaOcurrida: null,
      diasParaRegistrar: 3,
      diasDeOcurrencia: null,
      evidencia: 'programada',
      estado: 'registrada',
    });
  });

  it('no infiere una fecha esperada por nombre, cercanía, ni otra recurrencia del mismo día', () => {
    const filas = puntualidadDeRegistro(
      [
        sueldo({ id: 'sin-vinculo', recurrenceId: undefined }),
        sueldo({ id: 'cercano', date: '2026-12-11' }),
        sueldo({ id: 'otra', recurrenceId: '900' }),
      ],
      { materializadas },
      hoy,
    ).registradas;
    expect(filas).toHaveLength(3);
    expect(filas.every((f) => f.fechaEsperada === null && f.diasDeOcurrencia === null)).toBe(true);
    expect(filas.map((f) => f.evidencia).sort()).toEqual(['sinEvidencia', 'sinEvidencia', 'sinVinculo']);
  });

  it('sólo mide la ocurrencia con evidencia independiente y la distingue del atraso de registro', () => {
    const comprobadas = [
      {
        movimientoId: 'm1',
        recurrenciaId: 'sueldo',
        fechaEsperada: '2026-12-10',
        fechaOcurrida: '2026-12-12',
      },
    ];
    expect(
      puntualidadDeRegistro([sueldo({ date: '2026-12-12' })], { comprobadas }, hoy, 'America/Bogota').registradas[0],
    ).toMatchObject({
      evidencia: 'independiente',
      diasDeOcurrencia: 2,
      diasParaRegistrar: 1,
    });
    expect(
      puntualidadDeRegistro([sueldo({ recurrenceId: 'otra' })], { comprobadas }, hoy, 'America/Bogota').registradas[0],
    ).toMatchObject({ evidencia: 'sinEvidencia', diasDeOcurrencia: null });
    expect(
      puntualidadDeRegistro(
        [sueldo()],
        {
          comprobadas: [
            ...comprobadas,
            {
              ...comprobadas[0],
              fechaOcurrida: '2026-12-13',
            },
          ],
        },
        hoy,
      ).registradas[0],
    ).toMatchObject({ evidencia: 'sinEvidencia', diasDeOcurrencia: null });
  });

  it('muestra fechas efectivas futuras, mismo día y sellos ausentes como métricas distintas', () => {
    const filas = puntualidadDeRegistro(
      [
        sueldo({ id: 'futuro', date: '2026-12-20' }),
        sueldo({ id: 'sin-sello', registradoEl: undefined }),
        sueldo({ id: 'mismo-dia', date: '2026-12-13' }),
        sueldo({ id: 'no-asentado', status: 'pending' }),
        sueldo({ id: 'anulado', anulado: true }),
      ],
      {},
      hoy,
      'America/Bogota',
    ).registradas;
    expect(filas).toHaveLength(3);
    expect(filas[0]).toMatchObject({ movimientoId: 'futuro', diasParaRegistrar: -7, estado: 'efectivaFutura' });
    expect(filas[1]).toMatchObject({ movimientoId: 'mismo-dia', diasParaRegistrar: 0, estado: 'registrada' });
    expect(filas[2]).toMatchObject({ movimientoId: 'sin-sello', diasParaRegistrar: null });
  });

  it('una fecha comprobada con el mismo vínculo no se vuelve a listar como prevista', () => {
    const comprobadas = [
      {
        movimientoId: 'm1',
        recurrenciaId: 'sueldo',
        fechaEsperada: '2026-12-10',
        fechaOcurrida: '2026-12-12',
      },
    ];
    const proyectadas = [{ recurrence: recurrente, occurrence: '2026-12-10' }];
    expect(puntualidadDeRegistro([sueldo()], { comprobadas, proyectadas }, hoy, 'America/Bogota').previstas).toEqual(
      [],
    );
  });

  it('separa previsiones futuras y fechas pasadas sin registro, sin contar las materializadas ni duplicar', () => {
    const proyectadas = ['2026-12-21', '2026-12-19', '2026-12-15', '2026-12-15', '2026-12-10', '2026-02-30'].map(
      (occurrence) => ({ recurrence: recurrente, occurrence }),
    );
    const { previstas } = puntualidadDeRegistro([], { proyectadas, materializadas }, hoy, 'America/Bogota');
    expect(previstas.map((p) => [p.fechaEsperada, p.estado])).toEqual([
      ['2026-12-15', 'sinRegistro'],
      ['2026-12-19', 'previstaHoy'],
      ['2026-12-21', 'futura'],
    ]);
  });
});
