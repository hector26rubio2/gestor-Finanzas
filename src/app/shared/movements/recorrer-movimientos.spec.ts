import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { ApiMovement, ApiMovementPage, MovementQuery } from '@core/api';
import { recorrerMovimientos } from './recorrer-movimientos';

const fila = (id: string) => ({ id }) as ApiMovement;
const conjunto = (ids: string[], total: number | null, nextCursor?: string): ApiMovementPage<ApiMovement> => ({
  items: ids.map(fila),
  page: 1,
  size: 100,
  total,
  totalPages: 1,
  hasNext: !!nextCursor,
  nextCursor: nextCursor ?? null,
});

describe('recorrido de movimientos', () => {
  it('mantiene filtros y permite la paginación numerada si la API no entrega cursor', async () => {
    const consulta = { filter: { cards: ['tarjeta-ficticia'] }, accountId: 'cuenta-ficticia', search: 'gasto' };
    const movements = vi
      .fn()
      .mockReturnValueOnce(of({ ...conjunto(['uno'], 2), hasNext: true }))
      .mockReturnValueOnce(of(conjunto(['dos'], 2)));

    await expect(recorrerMovimientos({ movements }, consulta)).resolves.toEqual({
      movs: [fila('uno'), fila('dos')],
      completos: true,
    });
    expect(movements.mock.calls).toEqual([
      [{ ...consulta, page: 1, pageSize: 100, after: undefined }],
      [{ ...consulta, page: 2, pageSize: 100, after: undefined }],
    ]);
  });

  it('respeta el límite estricto aunque el servidor anuncie más registros', async () => {
    const movements = vi.fn(({ page }: MovementQuery) => of(conjunto([String(page)], 5001, String(page + 1))));
    const resultado = await recorrerMovimientos({ movements }, {}, { maximoDePaginas: 40 });
    expect(resultado.completos).toBe(false);
    expect(resultado.movs).toHaveLength(40);
    expect(movements).toHaveBeenCalledTimes(40);
  });

  it('no consume ni devuelve la página si cambió la sesión mientras viajaba', async () => {
    const respuesta = new Subject<ApiMovementPage<ApiMovement>>();
    const movements = vi.fn().mockReturnValue(respuesta);
    let vigente = true;
    const resultado = recorrerMovimientos({ movements }, {}, { vigente: () => vigente });
    vigente = false;
    respuesta.next(conjunto(['de-otra-sesión'], null, 'siguiente'));
    await expect(resultado).resolves.toEqual({ movs: [], completos: false });
    expect(movements).toHaveBeenCalledTimes(1);
  });

  it('no considera completo un final nominal que repite filas o cambia el total', async () => {
    const movements = vi
      .fn()
      .mockReturnValueOnce(of(conjunto(['a'], 2, 'siguiente')))
      .mockReturnValueOnce(of(conjunto(['a', 'b'], 3)));
    await expect(recorrerMovimientos({ movements }, {})).resolves.toEqual({
      movs: [fila('a'), fila('b')],
      completos: false,
    });
  });
});
