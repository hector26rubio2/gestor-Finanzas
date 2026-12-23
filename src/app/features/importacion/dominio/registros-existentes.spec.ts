import { describe, expect, it, vi } from 'vitest';
import { P } from '@core/modelo/permissions';
import { opcionesDeReferencias, referenciasDeDestino, registrosExistentes } from './registros-existentes';

const fuentes = {
  personas: [{ id: 'p1', name: 'Ana ficticia' }],
  categorias: vi.fn(() => []),
  cuentas: [{ id: 'c1', name: 'Nómina', type: 'checking' as const, currency: 'COP', openingBalance: 0 }],
  deudas: vi.fn(() => []),
};

describe('registros existentes que la carga puede referenciar', () => {
  it('sin permisos no expone ni consulta registros', () => {
    const resultado = registrosExistentes({ ...fuentes, permite: () => false });
    expect(Object.values(resultado).every((filas) => filas!.length === 0)).toBe(true);
    expect(fuentes.categorias).not.toHaveBeenCalled();
    expect(fuentes.deudas).not.toHaveBeenCalled();
  });

  it('expone solo las colecciones permitidas', () => {
    const resultado = registrosExistentes({ ...fuentes, permite: (permiso) => permiso === P.cuentas.ver });
    expect(resultado['accounts']).toEqual([{ ref: 'vinculo:c1', name: 'Nómina', currency: 'COP', kind: 'Checking' }]);
    expect(resultado['people']).toEqual([]);
  });

  it('solo ofrece tarjetas existentes con el permiso específico para listarlas', () => {
    const cuentas = [
      {
        id: 'tc1',
        name: 'Tarjeta ficticia',
        type: 'credit' as const,
        currency: 'COP',
        openingBalance: 0,
        limit: 1_000_000,
        cutDay: 15,
        dueDay: 25,
      },
    ];
    const sinTarjetas = registrosExistentes({ ...fuentes, cuentas, permite: (permiso) => permiso === P.cuentas.ver });
    expect(sinTarjetas['cards']).toEqual([]);
    const conTarjetas = registrosExistentes({
      ...fuentes,
      cuentas,
      permite: (permiso) => permiso === P.cuentas.tarjetas.listar,
    });
    expect(conTarjetas['cards']).toMatchObject([{ ref: 'vinculo:tc1', name: 'Tarjeta ficticia' }]);
  });

  it('prefiere la fila del documento sobre la existente con la misma referencia', () => {
    const doc = { people: [{ ref: 'p1', name: 'Del lote' }] };
    const existentes = {
      people: [
        { ref: 'p1', name: 'Existente' },
        { ref: 'p2', name: 'Otra' },
      ],
    };
    expect(referenciasDeDestino('people', doc, existentes).map((r) => r['name'])).toEqual(['Del lote', 'Otra']);
  });

  it('distingue etiquetas repetidas y omite inactivas', () => {
    const opciones = opcionesDeReferencias(
      [{ ref: 'a', name: 'Caja' }, { ref: 'b', name: 'Caja' }, { ref: 'c', isActive: false }, { ref: 'vinculo:d' }],
      'Cuentas',
    );
    expect(opciones.map((o) => o.label)).toEqual(['Caja', 'Caja (2)', 'Cuentas']);
  });
});
