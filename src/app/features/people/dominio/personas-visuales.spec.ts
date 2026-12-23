import type { Person } from '@core/state';
import { describe, expect, it } from 'vitest';
import { personasDeVista, saldoPrincipal, subtituloDeSaldo, tonoDeComportamiento } from './personas-visuales';

const personas: Person[] = [
  { id: '1', name: 'Ana', owed: 250000, owing: 0 },
  { id: '2', name: 'Carlos', owed: 0, owing: 180000 },
  { id: '3', name: 'Laura', owed: 500000, owing: 120000 },
];

describe('vista visual de personas', () => {
  it('separa entidades sin perder sus relaciones financieras', () => {
    const banco: Person = { id: 'b', name: 'Banco', kind: 'institution', owed: 0, owing: 350 };
    const datos = [...personas, banco];
    expect(personasDeVista(datos, 'personas')).toEqual(personas);
    expect(personasDeVista(datos, 'entidades')).toEqual([banco]);
    expect(personasDeVista(datos, 'debo')).toContain(banco);
    expect(personasDeVista(datos, 'entidades')).toEqual([banco]);
  });

  it('filtra quién debe y a quién se debe sin ocultar la vista completa', () => {
    expect(personasDeVista(personas, 'personas')).toEqual(personas);
    expect(personasDeVista(personas, 'me-deben').map((persona) => persona.name)).toEqual(['Ana', 'Laura']);
    expect(personasDeVista(personas, 'debo').map((persona) => persona.name)).toEqual(['Carlos', 'Laura']);
  });

  it('elige el saldo de la pestaña y el mayor saldo en la vista completa', () => {
    expect(saldoPrincipal(personas[2], 'me-deben')).toEqual({ tipo: 'owed', valor: 500000 });
    expect(saldoPrincipal(personas[2], 'debo')).toEqual({ tipo: 'owing', valor: 120000 });
    expect(saldoPrincipal(personas[2], 'personas')).toEqual({ tipo: 'owed', valor: 500000 });
  });

  it('asigna un tono a cada estado de pago', () => {
    expect(tonoDeComportamiento('atrasado')).toBe('peligro');
    expect(tonoDeComportamiento('alDia')).toBe('exito');
    expect(tonoDeComportamiento('sinPlazo')).toBe('aviso');
    expect(tonoDeComportamiento('sinDeudas')).toBe('neutro');
  });

  it('decide el subtítulo del saldo: quién debe o «al día» cuando no hay saldo', () => {
    expect(subtituloDeSaldo(personas[0], 'personas')).toBe('owed');
    expect(subtituloDeSaldo(personas[1], 'personas')).toBe('owing');
    expect(subtituloDeSaldo(personas[0], 'debo')).toBe('alDia');
    expect(subtituloDeSaldo(personas[1], 'me-deben')).toBe('alDia');
    expect(subtituloDeSaldo({ id: '4', name: 'Eva', owed: 0, owing: 0 }, 'personas')).toBe('alDia');
  });
});

it('archivadas conservan su historial visible y vuelven a deudas si una reversión reabre saldo', () => {
  const archivada = { id: 'archivada', name: 'Archivada', owed: 0, owing: 0, isActive: false };
  const reabierta = { ...archivada, id: 'reabierta', owing: 100 };
  expect(personasDeVista([archivada, reabierta], 'personas')).toEqual([]);
  expect(personasDeVista([archivada, reabierta], 'archivadas')).toEqual([archivada, reabierta]);
  expect(personasDeVista([archivada, reabierta], 'debo')).toEqual([reabierta]);
});

it('filtra pendientes nativos aunque COP sea cero', () => {
  const usd = {
    id: 'usd',
    name: 'USD',
    owed: 0,
    owing: 0,
    otherCurrencies: [{ currency: 'USD', owed: 123.45, owing: 0 }],
  };
  expect(personasDeVista([usd], 'me-deben')).toEqual([usd]);
  expect(personasDeVista([usd], 'debo')).toEqual([]);
});
