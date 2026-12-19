import { describe, expect, it } from 'vitest';
import type { Movement } from './view-model';
import { trayectoDeInversion } from './trayecto-de-inversion';

describe('trazabilidad de aportes y retiros', () => {
  it('pone la cuenta y la inversión en el orden que corresponde', () => {
    const m = { movimientoDeInversion: { id: 'cdt', nombre: 'Mi CDT', sentido: 'aporte' } } as Movement;
    expect(trayectoDeInversion(m, 'Ahorros')).toEqual({ origen: 'Ahorros', destino: 'Mi CDT' });
    const retiro = { ...m, movimientoDeInversion: { id: 'cdt', sentido: 'retiro' as const } };
    expect(trayectoDeInversion(retiro, 'Ahorros', 'Mi CDT')).toEqual({ origen: 'Mi CDT', destino: 'Ahorros' });
    expect(trayectoDeInversion(retiro)).toEqual({ origen: undefined, destino: undefined });
  });
});
