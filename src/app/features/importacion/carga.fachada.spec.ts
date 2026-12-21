import { describe, expect, it, vi } from 'vitest';
import { Observable, of, Subject, throwError } from 'rxjs';
import { API_ROUTES } from '@core/api/api-routes';
import { ApiRequest } from '@core/http/api-http-client';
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

const recibo = { creados: 1, enlazados: 0, omitidos: 0 };
const reglas = {
  acceso: () => true,
  vistaPrevia: () => true,
  permiteModo: () => true,
  editando: () => false,
  vigente: () => true,
  alComenzar: () => undefined,
};

function montar(responder: (solicitud: ApiRequest) => Observable<unknown> = () => of(plan)) {
  const request = vi.fn(responder);
  const fachada = new CargaFachada({
    request: <T>(solicitud: ApiRequest) => request(solicitud) as Observable<T>,
  });
  fachada.actualizar([{ modo: 'pegar', datos: datos('Ana ficticia') }], contexto);
  return { fachada, request };
}

describe('Fachada de Carga histórica', () => {
  it('solo envía el lote confirmado y conserva el contrato de ambas peticiones', async () => {
    const { fachada, request } = montar((solicitud) => of(solicitud.path.endsWith('/preview') ? plan : recibo));
    expect(await fachada.enviar(false, false, reglas)).toEqual({ tipo: 'omitido' });
    expect(await fachada.enviar(true, false, reglas)).toEqual({ tipo: 'vista-previa', plan });
    expect(await fachada.enviar(false, false, reglas)).toEqual({ tipo: 'confirmar' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(await fachada.enviar(false, true, reglas)).toEqual({ tipo: 'aplicado', recibo });
    const payload = { method: 'POST', body: datos('Ana ficticia'), params: { modalidad: 'pegar' } };
    expect(request).toHaveBeenNthCalledWith(1, { ...payload, path: API_ROUTES.meImport + '/preview' });
    expect(request).toHaveBeenNthCalledWith(2, { ...payload, path: API_ROUTES.meImport });
  });

  it('no acepta una vista previa tardía de otro borrador ni inicia envíos simultáneos', async () => {
    const respuesta = new Subject<Plan>();
    const { fachada, request } = montar(() => respuesta);
    const pendiente = fachada.enviar(true, false, reglas);
    expect(fachada.ocupado()).toBe(true);
    expect(await fachada.enviar(true, false, reglas)).toEqual({ tipo: 'omitido' });
    const arrayBuffer = vi.fn(async () => new TextEncoder().encode('datos ficticios').buffer);
    expect(await fachada.leerArchivo({ name: 'lote.tsv', size: 15, arrayBuffer } as unknown as File)).toBeUndefined();
    expect(arrayBuffer).not.toHaveBeenCalled();
    fachada.actualizar([{ modo: 'archivo', datos: datos('Ana ficticia') }], contexto);
    respuesta.next(plan);
    expect(await pendiente).toEqual({ tipo: 'omitido' });
    expect(fachada.plan()).toBeNull();
    expect(fachada.ocupado()).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('marca el guardado pendiente y una confirmación perdida no reenvía la escritura', async () => {
    const respuesta = new Subject<typeof recibo>();
    const { fachada, request } = montar((solicitud) => (solicitud.path.endsWith('/preview') ? of(plan) : respuesta));
    await fachada.enviar(true, false, reglas);
    const pendiente = fachada.enviar(false, true, reglas);
    expect(fachada.aplicando()).toBe(true);
    expect(await fachada.enviar(false, true, reglas)).toEqual({ tipo: 'omitido' });
    respuesta.error({ status: 0 });
    expect(await pendiente).toEqual({ tipo: 'error', estado: 0 });
    expect(fachada.aplicando()).toBe(false);
    expect(fachada.lotes()).toHaveLength(1);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('no aplica el lote al revocar el permiso de la modalidad después de abrir la confirmación', async () => {
    const { fachada, request } = montar();
    await fachada.enviar(true, false, reglas);
    expect(await fachada.enviar(false, false, reglas)).toEqual({ tipo: 'confirmar' });
    const revocado = { ...reglas, permiteModo: () => false };
    expect(await fachada.enviar(false, true, revocado)).toEqual({ tipo: 'omitido' });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('sin permiso de vista previa permite confirmar sin previsualizar y libera el bloqueo si falla', async () => {
    const permitidoSinVista = { ...reglas, vistaPrevia: () => false };
    const { fachada, request } = montar(() => throwError(() => ({ status: 403 })));
    expect(await fachada.enviar(true, false, permitidoSinVista)).toEqual({ tipo: 'omitido' });
    expect(await fachada.enviar(false, false, permitidoSinVista)).toEqual({ tipo: 'confirmar' });
    expect(await fachada.enviar(false, true, permitidoSinVista)).toEqual({ tipo: 'error', estado: 403 });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ path: API_ROUTES.meImport }));
    expect(fachada.ocupado()).toBe(false);
    expect(fachada.lotes()).toHaveLength(1);
  });

  it('conserva el borrador y plan válidos si la preparación del nuevo lote falla', async () => {
    const { fachada } = montar();
    const enviado = fachada.doc();
    await fachada.enviar(true, false, reglas);
    expect(() => fachada.actualizar([{ modo: 'pegar', datos: { schemaVersion: 2 } }], contexto)).toThrow(
      /schemaVersion 1/,
    );
    expect(fachada.doc()).toBe(enviado);
    expect(fachada.plan()).toBe(plan);
  });
  it('prepara el abono manual en el documento sin modificar la fila del borrador', () => {
    const { fachada } = montar();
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
