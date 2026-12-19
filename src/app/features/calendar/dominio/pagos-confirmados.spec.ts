import { correspondeAvisoDePago, resumirPago, type AplicacionConfirmada } from './pagos-confirmados';

const fecha = '2026-12-17';
const vence = { id: 'tarjeta:diciembre', venceEl: fecha, moneda: 'COP', importeMenor: 100 };
const pago = (cambios: Partial<AplicacionConfirmada> = {}): AplicacionConfirmada => ({
  vencimientoId: vence.id,
  movimientoId: 'p1',
  pagadoEl: '2026-12-15',
  moneda: 'COP',
  importeMenor: 100,
  confirmada: true,
  ...cambios,
});

describe('pagos confirmados de un vencimiento', () => {
  it('distingue pendiente y vencido sin pagos confirmados', () => {
    expect(resumirPago(vence, [], fecha).estado).toBe('pendiente');
    expect(resumirPago(vence, [], '2026-12-18').estado).toBe('vencido');
  });
  it('conserva la fecha y el movimiento de un pago anticipado o a tiempo', () => {
    expect(resumirPago(vence, [pago()], fecha)).toMatchObject({
      estado: 'pagado',
      cubiertoEl: '2026-12-15',
      saldo: 0,
      pagos: [{ movimientoId: 'p1' }],
    });
    expect(resumirPago(vence, [pago({ pagadoEl: fecha })], fecha).estado).toBe('pagado');
  });
  it('mide la demora por el abono que completa la obligación', () => {
    const parcial = pago({ importeMenor: 40 });
    expect(resumirPago(vence, [parcial], '2026-12-18')).toMatchObject({
      estado: 'parcial',
      saldo: 60,
      vencido: true,
    });
    expect(
      resumirPago(
        vence,
        [pago({ movimientoId: 'p2', importeMenor: 60, pagadoEl: '2026-12-18' }), parcial],
        '2026-12-18',
      ),
    ).toMatchObject({ estado: 'pagado-con-demora', cubiertoEl: '2026-12-18' });
  });
  it('excluye duplicados, anulados, pendientes, futuros, monedas y vencimientos ajenos', () => {
    const parcial = pago({ importeMenor: 40 });
    expect(
      resumirPago(
        vence,
        [
          parcial,
          parcial,
          pago({ movimientoId: 'p2', anulada: true }),
          pago({ movimientoId: 'p3', confirmada: false }),
          pago({ movimientoId: 'p4', pagadoEl: '2026-12-18' }),
          pago({ movimientoId: 'p5', moneda: 'USD' }),
          pago({ movimientoId: 'p6', vencimientoId: 'otro' }),
        ],
        fecha,
      ),
    ).toMatchObject({ estado: 'parcial', saldo: 60, pagos: [{ movimientoId: 'p1' }] });
  });
  it('solo permite avisar dentro de la ventana configurada y con saldo verificable', () => {
    expect(correspondeAvisoDePago(vence, [], '2026-12-14', 3)).toBe(true);
    expect(correspondeAvisoDePago(vence, [], '2026-12-14', 2)).toBe(false);
    expect(correspondeAvisoDePago(vence, [], fecha, 0)).toBe(true);
    expect(correspondeAvisoDePago(vence, [pago()], fecha, 3)).toBe(false);
    expect(correspondeAvisoDePago(vence, [], '2026-12-18', 3)).toBe(false);
    expect(correspondeAvisoDePago({ ...vence, importeMenor: null }, [], fecha, 3)).toBe(false);
    expect(resumirPago({ ...vence, importeMenor: null }, [pago()], fecha).estado).toBe('sin-confirmar');
  });
});
