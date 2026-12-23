import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { ApiTransport } from '@core/http/api-http-client';
import type { Fila, Lote, Plan } from '../borrador';
import { CargaFachada } from '../carga.fachada';
import { loteDesdeExtracto, type CuentaDeExtracto } from './lote-desde-extracto';

const cuenta: CuentaDeExtracto = { id: 'c1', name: 'Nómina', type: 'checking', currency: 'COP' };
const tarjeta: CuentaDeExtracto = {
  id: 't1',
  name: 'Visa',
  type: 'credit',
  currency: 'COP',
  limit: 5000000,
  cutDay: 15,
  dueDay: 30,
  annualRate: 28,
};

const gasto = { fecha: '2026-10-01', descripcion: 'Mercado', importe: -50000, ocurrencia: 0 };
const ingreso = { fecha: '2026-10-05', descripcion: '', importe: 3500000, ocurrencia: 0 };

function datosDe(filas: (typeof gasto)[], destino: CuentaDeExtracto) {
  const resultado = loteDesdeExtracto(filas, destino);
  if (resultado.tipo !== 'lote') throw Error(resultado.motivo);
  return resultado.lote.datos as Record<string, Fila[]>;
}

describe('lote de carga desde un extracto', () => {
  it('vincula la cuenta existente y traduce gastos e ingresos', () => {
    const datos = datosDe([gasto, ingreso], cuenta);
    expect(datos['accounts']).toEqual([{ ref: 'vinculo:c1', name: 'Nómina', currency: 'COP', kind: 'Checking' }]);
    expect(datos['movements']).toEqual([
      {
        ref: expect.stringMatching(/^extracto-/),
        date: '2026-10-01',
        kind: 'Expense',
        effect: 'Expense',
        flow: 'Outflow',
        amount: '50000',
        currency: 'COP',
        description: 'Mercado',
        accountRef: 'vinculo:c1',
      },
      expect.objectContaining({ kind: 'Income', flow: 'Inflow', amount: '3500000' }),
    ]);
    expect(datos['movements'][1]).not.toHaveProperty('description');
  });

  it('en tarjeta usa compra, enlaza la tarjeta y expresa la tasa como fracción', () => {
    const datos = datosDe([gasto], tarjeta);
    expect(datos['cards'][0]).toMatchObject({ ref: 'vinculo:t1', purchaseApr: 0.28 });
    expect(datos['movements'][0]).toMatchObject({ kind: 'CardPurchase', cardRef: 'vinculo:t1' });
  });

  it('las referencias son estables y distinguen repeticiones', () => {
    const [primera, segunda] = datosDe([gasto, { ...gasto, ocurrencia: 1 }], cuenta)['movements'];
    expect(datosDe([gasto], cuenta)['movements'][0]['ref']).toBe(primera['ref']);
    expect(segunda['ref']).not.toBe(primera['ref']);
  });

  it.each([
    ['sin-filas', [], cuenta],
    ['abono-sin-origen', [ingreso], tarjeta],
    ['tarjeta-incompleta', [gasto], { ...tarjeta, cutDay: undefined }],
  ] as const)('rechaza %s sin producir un lote parcial', (motivo, filas, destino) => {
    expect(loteDesdeExtracto(filas, destino)).toEqual({ tipo: 'no-representable', motivo });
  });
});

describe('el lote del extracto pasa por vista previa y confirmación atómica', () => {
  const plan = { puedeConfirmar: true, totales: {}, grafo: { nodos: [], enlaces: [] } } as unknown as Plan;
  const acceso = {
    acceso: () => true,
    preview: () => true,
    permite: () => true,
    permiteModo: (modo: Lote['modo']) => modo === 'archivo',
  };

  function preparar(request: ReturnType<typeof vi.fn>) {
    const resultado = loteDesdeExtracto([gasto, ingreso], cuenta);
    if (resultado.tipo !== 'lote') throw Error(resultado.motivo);
    const fachada = new CargaFachada({ request } as unknown as ApiTransport, acceso);
    fachada.actualizar([resultado.lote], { tipos: resultado.colecciones, esquema: {}, existentes: () => ({}) });
    return fachada;
  }

  it('envía todas las filas juntas y confirma exactamente lo previsualizado', async () => {
    const request = vi
      .fn()
      .mockReturnValueOnce(of(plan))
      .mockReturnValueOnce(of({ creados: 2, enlazados: 1, omitidos: 0 }));
    const fachada = preparar(request);

    expect((await fachada.enviar(true)).tipo).toBe('vista-previa');
    expect((await fachada.enviar(false, true)).tipo).toBe('aplicado');

    const [vista, confirmacion] = request.mock.calls.map(([llamada]) => llamada);
    expect(confirmacion.body).toBe(vista.body);
    expect(confirmacion.params).toEqual({ modalidad: 'archivo' });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('no confirma sin vista previa', async () => {
    const request = vi.fn();
    expect((await preparar(request).enviar(false, true)).tipo).toBe('omitido');
    expect(request).not.toHaveBeenCalled();
  });

  it('un rechazo por permisos no reintenta fila por fila', async () => {
    const request = vi.fn().mockReturnValue(throwError(() => ({ status: 403 })));
    expect(await preparar(request).enviar(true)).toEqual({ tipo: 'error', estado: 403 });
    expect(request).toHaveBeenCalledTimes(1);
  });
});
