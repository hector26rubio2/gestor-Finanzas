import { describe, expect, it } from 'vitest';
import { P } from '@core/session';
import { construirKpisFijos } from './kpis-fijos';

describe('indicadores fijos del tablero', () => {
  it('el recuento se formatea con el idioma de la sesión', () => {
    const kpis = construirKpisFijos({
      allows: (permiso) => permiso === P.dashboard.kpi.recuento,
      t: (clave) => clave,
      money: (valor) => String(valor),
      number: (valor) => `n:${valor}`,
      periodLabel: '',
      net: 0,
      income: 0,
      expense: 0,
      count: 1234,
      tendencia: () => ({ series: [], delta: null, status: null, ranges: null, caption: '' }),
    });
    expect(kpis[0].value).toBe('n:1234');
  });
});
