import { describe, expect, it, vi } from 'vitest';
import { Plan } from './borrador';
import { CargaFachada } from './carga.fachada';
import { ContextoDeCarga } from './dominio/preparar-lote-de-carga';

const datos = (nombre: string) => ({ schemaVersion: 1, people: [{ ref: 'p1', name: nombre }] });
const contexto: ContextoDeCarga = { tipos: ['people'], esquema: {}, existentes: () => ({}) };
const plan: Plan = {
  puedeConfirmar: true,
  aplicadoAntes: null,
  truncado: false,
  totales: { nuevos: 1 },
  registros: [],
  errores: [],
  grafo: { nodos: [], enlaces: [] },
  detalles: [],
};

describe('Fachada de Carga histórica', () => {
  it('asocia la vista previa al borrador enviado y no acepta una respuesta obsoleta', () => {
    const fachada = new CargaFachada();
    fachada.actualizar([{ modo: 'pegar', datos: datos('Ana ficticia') }], contexto);
    const inicial = fachada.solicitud();
    expect(fachada.coincideConVistaPrevia(inicial)).toBe(false);
    expect(fachada.aceptarVistaPrevia(inicial, plan)).toBe(true);
    expect(fachada.coincideConVistaPrevia(fachada.solicitud())).toBe(true);

    fachada.actualizar([{ modo: 'archivo', datos: datos('Ana ficticia') }], contexto);
    expect(fachada.plan()).toBeNull();
    expect(fachada.aceptarVistaPrevia(inicial, plan)).toBe(false);
    const siguiente = fachada.solicitud();
    expect(siguiente.request.params.modalidad).toBe('archivo');
    expect(fachada.coincideConVistaPrevia(siguiente)).toBe(false);
    expect(fachada.aceptarVistaPrevia(siguiente, plan)).toBe(true);
  });

  it('conserva el borrador y plan válidos si la preparación del nuevo lote falla', () => {
    const fachada = new CargaFachada();
    fachada.actualizar([{ modo: 'archivo', datos: datos('Ana ficticia') }], contexto);
    const enviado = fachada.solicitud();
    fachada.aceptarVistaPrevia(enviado, plan);
    expect(() => fachada.actualizar([{ modo: 'pegar', datos: { schemaVersion: 2 } }], contexto)).toThrow(
      /schemaVersion 1/,
    );
    expect(fachada.doc()).toBe(enviado.request.body);
    expect(fachada.plan()).toBe(plan);
  });

  it('prepara el abono manual en el documento sin modificar la fila del borrador', () => {
    const fachada = new CargaFachada();
    const pago = {
      ref: 'pago-01',
      kind: 'LoanRepayment',
      obligationRef: 'vinculo:prestamo',
      date: '2026-10-13',
      capitalPagado: '300000',
      interesesPagados: '0',
    };
    const existentes = vi.fn(() => ({
      obligations: [{ ref: 'vinculo:prestamo', counterpartyRef: 'vinculo:persona' }],
      people: [{ ref: 'vinculo:persona', name: 'Ana ficticia' }],
    }));
    fachada.actualizar([{ modo: 'manual', datos: { schemaVersion: 1, movements: [pago] } }], {
      tipos: ['people', 'obligations', 'movements'],
      esquema: { movements: { items: { properties: { obligationRef: { 'x-ref': 'obligations' } } } } },
      existentes,
    });
    expect(fachada.doc()['obligations']).toEqual([
      {
        ref: 'vinculo:prestamo',
        counterpartyRef: 'vinculo:persona',
        entries: [
          {
            ref: 'abono-pago-01',
            type: 'Payment',
            date: '2026-10-13',
            principalDelta: '-300000',
            interestDelta: '-0',
            movementRef: 'pago-01',
          },
        ],
      },
    ]);
    expect(fachada.doc()['movements']).toEqual([
      {
        ref: 'pago-01',
        kind: 'LoanRepayment',
        obligationRef: 'vinculo:prestamo',
        date: '2026-10-13',
        counterpartyRef: 'vinculo:persona',
      },
    ]);
    expect(pago.capitalPagado).toBe('300000');
    expect(fachada.lotes()[0].datos['movements']).toEqual([pago]);
  });
});
