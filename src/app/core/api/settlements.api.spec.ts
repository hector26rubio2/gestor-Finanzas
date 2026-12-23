import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { API_TRANSPORT } from '@core/http/api-http-client';
import { TransportFalso } from '@testing/transport-falso';
import { SettlementsApi } from './settlements.api';

const liquidacion = { id: 'liq-1', counterparty: { id: 'p1', name: 'Camilo' } };

function api(cuerpo: unknown) {
  TestBed.configureTestingModule({
    providers: [
      { provide: API_TRANSPORT, useValue: new TransportFalso().responder('GET /api/v1/settlements', { body: cuerpo }) },
    ],
  });
  return TestBed.inject(SettlementsApi);
}

describe('SettlementsApi.settlements', () => {
  it('desenvuelve la pagina que devuelve el servidor', async () => {
    const lista = await firstValueFrom(
      api({ items: [liquidacion], size: 1, total: 1, hasNext: false, nextCursor: null }).settlements(),
    );
    expect(lista).toEqual([liquidacion]);
  });

  it('acepta una lista directa', async () => {
    expect(await firstValueFrom(api([liquidacion]).settlements())).toEqual([liquidacion]);
  });
});

describe('historial de liquidaciones por persona', () => {
  function conTransporte(transport: TransportFalso) {
    TestBed.configureTestingModule({ providers: [{ provide: API_TRANSPORT, useValue: transport }] });
    return TestBed.inject(SettlementsApi);
  }

  it('recorre toda la paginación de una persona, omite ajenos y conserva el corte más antiguo', async () => {
    const primera = Array.from({ length: 50 }, (_, i) => ({ ...liquidacion, id: 'corte-' + i }));
    const antiguo = { ...liquidacion, id: 'antiguo' };
    const transport = new TransportFalso().responder('GET /api/v1/settlements', ({ params }) => {
      expect(params?.['counterparty']).toBe('p1');
      return params?.['after'] === 'paginados'
        ? { body: { items: [antiguo, { id: 'ajeno', counterparty: { id: 'p2' } }], hasNext: false } }
        : { body: { items: primera, hasNext: true, nextCursor: 'paginados' } };
    });
    const lista = await firstValueFrom(conTransporte(transport).settlements('p1'));
    expect(lista).toEqual([...primera, antiguo]);
    expect(transport.peticiones).toHaveLength(2);
  });

  it('no se queda en un cursor repetido ni publica historial parcial', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/settlements', {
      body: { items: [liquidacion], hasNext: true, nextCursor: 'repetido' },
    });
    await expect(firstValueFrom(conTransporte(transport).settlements('p1'))).rejects.toThrow('Cursor');
    expect(transport.peticiones).toHaveLength(2);
  });

  it('no solicita la segunda página si la identidad/persona cambió', async () => {
    let vigente = true;
    const transport = new TransportFalso().responder('GET /api/v1/settlements', () => {
      vigente = false;
      return { body: { items: [liquidacion], hasNext: true, nextCursor: 'otro' } };
    });
    await expect(firstValueFrom(conTransporte(transport).settlements('p1', () => vigente))).rejects.toThrow('contexto');
    expect(transport.peticiones).toHaveLength(1);
  });
});
