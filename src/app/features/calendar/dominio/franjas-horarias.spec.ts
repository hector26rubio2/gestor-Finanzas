import { describe, expect, it } from 'vitest';
import { franjasDelDia, horaLocalDe, horasVisibles } from './franjas-horarias';

const local = (anio: number, mes: number, dia: number, hora: number, minuto = 0) =>
  new Date(anio, mes - 1, dia, hora, minuto).toISOString();

describe('hora local de un movimiento', () => {
  it('usa la hora de registro cuando se registró el mismo día de su fecha', () => {
    expect(horaLocalDe({ date: '2026-11-12', registradoEl: local(2026, 11, 12, 14, 35) })).toBe(14);
  });

  it('la hora propia del movimiento manda sobre la de registro', () => {
    expect(horaLocalDe({ date: '2026-11-10', hora: '08:05', registradoEl: local(2026, 11, 12, 21) })).toBe(8);
    expect(horaLocalDe({ date: '2026-11-10', hora: '23:59' })).toBe(23);
  });

  it('no tiene hora si se registró otro día', () => {
    expect(horaLocalDe({ date: '2026-11-10', registradoEl: local(2026, 11, 12, 9) })).toBeNull();
  });

  it('no tiene hora si no se conoce cuándo se registró', () => {
    expect(horaLocalDe({ date: '2026-11-12' })).toBeNull();
    expect(horaLocalDe({ date: '2026-11-12', registradoEl: 'no-es-fecha' })).toBeNull();
  });
});

describe('franjas de un día', () => {
  const movimientos = [
    { id: 'a', date: '2026-11-12', registradoEl: local(2026, 11, 12, 9, 10) },
    { id: 'b', date: '2026-11-12', registradoEl: local(2026, 11, 12, 9, 50) },
    { id: 'c', date: '2026-11-12', registradoEl: local(2026, 11, 12, 18) },
    { id: 'd', date: '2026-11-12', registradoEl: local(2026, 11, 20, 8) },
    { id: 'e', date: '2026-11-12' },
  ];

  it('agrupa por hora y deja aparte los que no tienen hora', () => {
    const franjas = franjasDelDia(movimientos);

    expect(franjas.sinHora.map((m) => m.id)).toEqual(['d', 'e']);
    expect(franjas.porHora.get(9)?.map((m) => m.id)).toEqual(['a', 'b']);
    expect(franjas.porHora.get(18)?.map((m) => m.id)).toEqual(['c']);
    expect(franjas.porHora.get(10)).toBeUndefined();
  });
});

describe('horas visibles', () => {
  it('mantiene las 24 franjas consecutivas incluso sin movimientos', () => {
    expect(horasVisibles()).toEqual(Array.from({ length: 24 }, (_, i) => i));
  });

  it('incluye ambos extremos de la jornada y separa las fechas sin hora', () => {
    const date = '2026-11-30';
    const franjas = franjasDelDia(
      ['00:05', '18:01', '22:00', '23:55', '24:00', '23:60', undefined].map((hora) => ({ date, hora })),
    );
    expect([...franjas.porHora.keys()]).toEqual([0, 18, 22, 23]);
    expect(franjas.sinHora.map((m) => m.hora)).toEqual(['24:00', '23:60', undefined]);
    expect(horaLocalDe({ date, registradoEl: '2026-12-01T00:00:00' })).toBeNull();
  });
});
