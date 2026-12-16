import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { ApiMovement, FinanceApiClient } from '@core/api';
import { traerTodos } from './movimientos-del-periodo';

const rango = { start: '2026-11-01', end: '2026-11-30' };
const fila = (id: string) => ({ id }) as ApiMovement;
function consulta(...respuestas: unknown[]) {
  const movements = vi.fn();
  for (const r of respuestas) movements.mockReturnValueOnce(of(r));
  return { movements, api: { movements } as unknown as FinanceApiClient };
}
describe('historial para informes', () => {
  it('reúne cursores y compara el total de la primera página con el resultado completo', async () => {
    const { movements, api } = consulta(
      { items: [fila('a')], hasNext: true, total: 2, nextCursor: 'uno' },
      { items: [fila('b')], hasNext: false, total: null },
    );
    await expect(traerTodos(api, rango)).resolves.toEqual({ movs: [fila('a'), fila('b')], completos: true });
    expect(movements.mock.calls[1]?.[0]).toMatchObject({ page: 2, after: 'uno' });
  });
  it('no duplica una fila ni declara completo un cursor repetido', async () => {
    const { movements, api } = consulta(
      { items: [fila('a')], hasNext: true, total: 3, nextCursor: 'uno' },
      { items: [fila('a'), fila('b')], hasNext: true, total: null, nextCursor: 'uno' },
    );
    await expect(traerTodos(api, rango)).resolves.toEqual({ movs: [fila('a'), fila('b')], completos: false });
    expect(movements).toHaveBeenCalledTimes(2);
  });
  it('marca cifras parciales si la última página no alcanza el total anunciado', async () => {
    const { api } = consulta({ items: [fila('a')], hasNext: false, total: 2 });
    await expect(traerTodos(api, rango)).resolves.toEqual({ movs: [fila('a')], completos: false });
  });
});
