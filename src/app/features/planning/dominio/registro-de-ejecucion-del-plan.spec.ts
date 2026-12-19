import { describe, expect, it } from 'vitest';
import type { ApiCategory } from '@core/api';
import { prepararRegistroDelPlan } from './registro-de-ejecucion-del-plan';

const cat = (name: string, type: number, isActive = true): ApiCategory => ({
  id: name,
  name,
  type,
  isActive,
  color: '',
  icon: '',
  parent: null,
  createdAt: '',
});
const categorias = [cat('Nómina', 1), cat('Viajes', 2), cat('Tecnología', 2), cat('Obsoleta', 2, false)];

describe('Detalle antes de registrar una acción del plan', () => {
  it('reutiliza solo categorías activas del tipo de movimiento y permite no tener sugerencia', () => {
    expect(prepararRegistroDelPlan('vacaciones', categorias, 'Viajes').categoria).toBe('Viajes');
    expect(prepararRegistroDelPlan('compra', categorias, 'Nómina').categoria).toBeUndefined();
    expect(prepararRegistroDelPlan('compra', categorias, 'Obsoleta').categoria).toBeUndefined();
    expect(prepararRegistroDelPlan('ingreso', categorias, 'Nómina').categoria).toBe('Nómina');
  });
  it('no convierte abonos, cobros de préstamo ni inversiones en ingreso o gasto de consumo', () => {
    for (const clase of ['abono', 'cobroDePrestamo', 'transferencia', 'inversion'] as const) {
      const registro = prepararRegistroDelPlan(clase, categorias, 'Viajes');
      expect(registro.categorias).toEqual([]);
      expect(registro.efectos).toMatchObject({ ingreso: false, gasto: false });
    }
    expect(prepararRegistroDelPlan('abono', categorias).efectos).toMatchObject({ caja: 'sale', deuda: 'disminuye' });
    expect(prepararRegistroDelPlan('inversion', categorias).efectos).toMatchObject({
      caja: 'sale',
      patrimonio: 'traslado',
    });
  });
  it('distingue reservar plata, transferirla y financiar una compra', () => {
    const reserva = prepararRegistroDelPlan('ahorro', categorias);
    expect(reserva.ruta).toBe('soloReserva');
    expect(reserva.efectos).toMatchObject({ caja: 'sinEfectoNeto', cajaLibre: 'menosDisponible' });
    expect(prepararRegistroDelPlan('transferencia', categorias).ruta).toBe('transfer');
    expect(prepararRegistroDelPlan('compra', categorias, 'Tecnología', true).efectos).toMatchObject({
      gasto: true,
      caja: 'sinEfectoNeto',
      deuda: 'porPagarSiFinanciada',
    });
  });
});
