import { expect, it } from 'vitest';
import { agruparPuntualidad, type EventoDePuntualidad } from './matriz-puntualidad';

it('separa demora medida de pagos pendientes y sin evidencia; no trata fechas futuras como atraso', () => {
  const base: EventoDePuntualidad = {
    id: 'a',
    grupoId: 'p',
    grupo: 'Persona demo',
    esperado: '2026-09-15',
    efectivo: '2026-09-15',
    registrado: null,
    dias: 0,
    estado: 'medido',
  };
  const [p] = agruparPuntualidad([
    base,
    { ...base, id: 'b', dias: 10 },
    { ...base, id: 'c', dias: 23, estado: 'pendiente', efectivo: null },
    { ...base, id: 'd', dias: null, estado: 'sinEvidencia' },
    { ...base, id: 'e', estado: 'futuro' },
  ]);
  expect(Object.fromEntries(Object.entries(p.bandas).map(([k, filas]) => [k, filas.map((f) => f.id)]))).toEqual({
    aTiempo: ['a'],
    hasta7: [],
    hasta30: ['b'],
    masDe30: [],
    pendiente: ['c'],
    sinEvidencia: ['d'],
  });
});
