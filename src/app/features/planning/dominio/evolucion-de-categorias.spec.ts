import { describe, expect, it } from 'vitest';
import type { Movement } from '@core/state';
import type { PartidaDeLiquidez } from './liquidez-del-plan';
import { evolucionDeCategorias } from './evolucion-de-categorias';

const categorias = [
  { id: 'mercado', nombre: 'Mercado' },
  { id: 'transporte', nombre: 'Transporte' },
];
const movimiento = (date: string, amount: number, cambios: Partial<Movement> = {}): Movement => ({
  id: date,
  date,
  amount: -amount,
  description: '',
  accountId: 'cuenta',
  category: 'Mercado',
  kind: 'expense',
  status: 'confirmed',
  ...cambios,
});
const partida = (origen: PartidaDeLiquidez['origen'], monto: number, id: string, categoria?: string) => ({
  id,
  nombre: id,
  origen,
  monto,
  categoria,
});

describe('evolucionDeCategorias', () => {
  it('separa el dato registrado del cierre e incluye los recurrentes una vez', () => {
    const resultado = evolucionDeCategorias(
      categorias,
      [
        movimiento('2026-10-01', 200),
        movimiento('2026-12-01', 300),
        movimiento('2026-12-05', 100),
        movimiento('2026-12-07', 50, { category: 'Transporte' }),
      ],
      [
        {
          id: '2026-12',
          partidas: [
            partida('recurrente', -300, 'mercado-real-futuro', 'Mercado'),
            partida('presupuesto', -200, 'presupuesto:mercado'),
            partida('presupuesto', -100, 'presupuesto:transporte'),
          ],
        },
        {
          id: '2027-01',
          partidas: [
            partida('recurrente', -300, 'mercado-real-futuro', 'Mercado'),
            partida('presupuesto', -600, 'presupuesto:mercado'),
          ],
        },
      ],
      '2026-12-18',
    );

    expect(resultado.meses).toEqual(['2026-10', '2026-12', '2027-01']);
    expect(resultado.categorias[0].puntos).toEqual([
      { registrado: 200, proyectado: null },
      { registrado: 400, proyectado: 900 },
      { registrado: null, proyectado: 900 },
    ]);
    expect(resultado.categorias[1].puntos[0]).toEqual({ registrado: null, proyectado: null });
  });

  it('no inventa gasto histórico ni registra pendientes, anulados, traslados o cuotas', () => {
    const resultado = evolucionDeCategorias(
      categorias,
      [
        movimiento('2026-11-01', 1_000, { status: 'pending' }),
        movimiento('2026-11-02', 1_000, { anulado: true }),
        movimiento('2026-11-03', 1_000, { movementSubtype: 'transfer' }),
        movimiento('2026-11-04', 1_000, { obligationId: 'hipoteca' }),
        movimiento('2026-12-19', 1_000),
      ],
      [
        {
          id: '2026-12',
          partidas: [
            partida('presupuesto', -100, 'presupuesto:mercado'),
            partida('tarjeta', -100, 'cuota:mercado'),
            partida('recurrente', 100, 'reembolso', 'Mercado'),
          ],
        },
      ],
      '2026-12-18',
    );

    expect(resultado.meses).toEqual(['2026-12']);
    expect(resultado.categorias[0].puntos).toEqual([{ registrado: null, proyectado: 100 }]);
  });

  it('no reduce al límite una categoría que excede el presupuesto', () => {
    const resultado = evolucionDeCategorias(
      categorias,
      [movimiento('2026-12-01', 1_050)],
      [{ id: '2026-12', partidas: [partida('recurrente', -100, 'compromiso', 'Mercado')] }],
      '2026-12-18',
    );

    expect(resultado.categorias[0].puntos).toEqual([{ registrado: 1_050, proyectado: 1_150 }]);
  });
});
