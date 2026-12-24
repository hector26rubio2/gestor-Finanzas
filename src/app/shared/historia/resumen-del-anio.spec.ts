import { Component, signal } from '@angular/core';
import { pruebaRender } from '@testing/prueba-render';
import { TransportFalso } from '@testing/transport-falso';
import { describe, expect, it } from 'vitest';
import { crearResumenDelAnio } from './resumen-del-anio';

@Component({ selector: 'fin-resumen-de-prueba', template: '' })
class ResumenDePrueba {
  readonly resumen = crearResumenDelAnio(signal({ start: '2020-01-01', end: '2020-12-31' }));
}

const conteos = [3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 250];

describe('resumen del año', () => {
  it('pide los doce conteos en una sola petición y no descarga los movimientos de un año pasado', async () => {
    const transport = new TransportFalso().responder('GET /api/v1/movements/monthly-counts', { body: conteos });
    const montado = pruebaRender(ResumenDePrueba, { transport });
    montado.store.remoteState.set('ready');
    montado.cambios();
    await montado.estable();

    expect(transport.peticiones.map((p) => `${p.method} ${p.path}`)).toEqual(['GET /api/v1/movements/monthly-counts']);
    expect(transport.peticiones[0].params).toEqual({ year: 2020 });
    expect(montado.component.resumen.conteosPorMes()).toEqual(conteos);
    expect(montado.component.resumen.fallo()).toBe(false);
  });

  it('si la carga falla no muestra cifras parciales y permite reintentar', async () => {
    let intento = 0;
    const transport = new TransportFalso().responder('GET /api/v1/movements/monthly-counts', () =>
      ++intento === 1 ? { error: { status: 503 } } : { body: conteos },
    );
    const montado = pruebaRender(ResumenDePrueba, { transport });
    montado.store.remoteState.set('ready');
    montado.cambios();
    await montado.estable();

    expect(montado.component.resumen.fallo()).toBe(true);
    expect(montado.component.resumen.conteosPorMes()).toBeNull();

    montado.component.resumen.reintentar();
    montado.cambios();
    await montado.estable();

    expect(montado.component.resumen.fallo()).toBe(false);
    expect(montado.component.resumen.conteosPorMes()).toEqual(conteos);
  });
});
