import { describe, expect, it } from 'vitest';
import type { Movement, Person } from '@core/modelo/view-model';
import { type ContextoDelFormulario, intencionDelFormulario } from './intencion-del-formulario';
import type { MovementFormModel } from './movement-form.fachada';

const camilo: Person = { id: 'persona-1', name: 'Camilo', owed: 0, owing: 0 };

function modelo(sobre: Partial<MovementFormModel> = {}): MovementFormModel {
  return {
    kind: 'expense',
    operationType: 'normal',
    date: '2026-10-01',
    description: 'Almuerzo',
    accountId: 'cuenta-1',
    targetId: '',
    category: 'Mercado',
    person: '',
    counterpartyId: '',
    borrowedCardName: '',
    amount: 45_900,
    ownership: 'own',
    recurring: 'false',
    recurrence: 'monthly',
    installmentCurrent: 1,
    installmentTotal: 1,
    loanProduct: 'personal',
    cardMode: 'purchase',
    originalCurrency: 'COP',
    originalAmount: 0,
    exchangeRate: 0,
    ...sobre,
  };
}

function contexto(sobre: Partial<ContextoDelFormulario> = {}): ContextoDelFormulario {
  return {
    moneda: 'COP',
    personaPorNombre: (nombre) => [camilo].find((p) => p.name === nombre),
    movimiento: () => undefined,
    ...sobre,
  };
}

const original: Movement = {
  id: 'mov-1',
  date: '2026-10-01',
  description: 'Almuerzo',
  accountId: 'cuenta-1',
  category: 'Mercado',
  kind: 'expense',
  amount: -45_900,
  status: 'confirmed',
};

it('en un aporte o retiro vinculado, editar categoría nunca reclasifica el flujo original', () => {
  const registro = {
    ...original,
    movimientoDeInversion: { id: 'cdt', nombre: 'Mi CDT', sentido: 'aporte' as const },
  };
  expect(
    intencionDelFormulario(
      modelo({ id: registro.id, category: 'Inversión', description: 'Aporte CDT', amount: 123, accountId: 'otra' }),
      contexto({ movimiento: () => registro }),
    ),
  ).toEqual({ tipo: 'reclasificacion', movimientoId: registro.id, categoria: 'Inversión', descripcion: 'Aporte CDT' });
});

describe('intencionDelFormulario', () => {
  it('mantiene la categoría al dividir una compra de cartera con tasa cero', () => {
    const partes = [
      { personaId: 'a', porcentaje: 30 },
      { personaId: 'b', porcentaje: 70 },
    ];
    expect(
      intencionDelFormulario(modelo({ cardBucket: 15, installmentTotal: 12, installmentRate: 0, partes }), contexto()),
    ).toMatchObject({ tipo: 'compraParaTercero', categoria: 'Mercado', balde: 15, cuotas: 12, tasaDeCuota: 0, partes });
  });
  it('gasto normal', () => {
    expect(intencionDelFormulario(modelo(), contexto())).toEqual({
      tipo: 'gasto',
      fecha: '2026-10-01',
      descripcion: 'Almuerzo',
      cuentaId: 'cuenta-1',
      monto: 45_900,
      categoria: 'Mercado',
      recurrente: false,
      cuotas: 1,
      tasaDeCuota: undefined,
      balde: undefined,
      enDolares: undefined,
    });
  });

  it('la frecuencia elegida viaja en la intención solo si el gasto es recurrente', () => {
    expect(intencionDelFormulario(modelo({ recurring: 'true', recurrence: 'weekly' }), contexto())).toMatchObject({
      recurrente: true,
      frecuencia: 'weekly',
    });
    expect(intencionDelFormulario(modelo({ recurrence: 'weekly' }), contexto())).not.toHaveProperty('frecuencia');
  });

  it('la hora del formulario viaja en la intención y vacía no se manda', () => {
    expect(intencionDelFormulario(modelo({ time: '14:30' }), contexto())).toMatchObject({ hora: '14:30' });
    expect(intencionDelFormulario(modelo({ time: '' }), contexto())).not.toHaveProperty('hora', '');
  });

  it('gasto en dolares lleva el monto original y la tasa', () => {
    expect(
      intencionDelFormulario(
        modelo({ amount: 0, originalAmount: 10, exchangeRate: 4000 }),
        contexto({ moneda: 'USD' }),
      ),
    ).toMatchObject({ tipo: 'gasto', monto: 40000, enDolares: { monto: 10, tasa: 4000 } });
  });

  it('gasto con persona conocida es una compra para tercero', () => {
    expect(intencionDelFormulario(modelo({ person: 'Camilo' }), contexto())).toMatchObject({
      tipo: 'compraParaTercero',
      terceroId: 'persona-1',
    });
  });

  it('gasto con persona desconocida sigue siendo un gasto', () => {
    expect(intencionDelFormulario(modelo({ person: 'Nadie' }), contexto())).toMatchObject({ tipo: 'gasto' });
  });

  it('ingreso normal enlaza la persona por nombre; recibido exige contraparte', () => {
    expect(intencionDelFormulario(modelo({ kind: 'income', person: 'Camilo' }), contexto())).toMatchObject({
      tipo: 'ingreso',
      contraparteId: 'persona-1',
      exigeContraparte: false,
    });
    expect(
      intencionDelFormulario(
        modelo({ kind: 'income', operationType: 'received', counterpartyId: 'persona-1' }),
        contexto(),
      ),
    ).toMatchObject({ tipo: 'ingreso', contraparteId: 'persona-1', exigeContraparte: true });
  });

  it('transferencia, avance y prestamos', () => {
    expect(
      intencionDelFormulario(modelo({ operationType: 'transfer', accountId: 'a', targetId: 'b' }), contexto()),
    ).toMatchObject({ tipo: 'transferencia', origenId: 'a', destinoId: 'b', monto: 45_900 });
    expect(
      intencionDelFormulario(
        modelo({
          operationType: 'advance',
          accountId: 'tarjeta',
          targetId: 'b',
          installmentTotal: 12,
          installmentRate: 2,
        }),
        contexto(),
      ),
    ).toMatchObject({ tipo: 'avance', tarjetaId: 'tarjeta', destinoId: 'b', cuotas: 12, tasaDeCuota: 2 });
    expect(
      intencionDelFormulario(
        modelo({ operationType: 'loan', counterpartyId: 'persona-1', monthlyRate: 1, termMonths: 6 }),
        contexto(),
      ),
    ).toMatchObject({
      tipo: 'prestamo',
      sentido: 'otorgado',
      contraparteId: 'persona-1',
      tasaMensual: 1,
      plazoMeses: 6,
    });
    expect(
      intencionDelFormulario(
        modelo({ kind: 'income', operationType: 'credit', counterpartyId: 'persona-1', loanProduct: 'mortgage' }),
        contexto(),
      ),
    ).toMatchObject({ tipo: 'prestamo', sentido: 'recibido', producto: 'mortgage' });
  });

  it.each(['transfer', 'advance'] as const)(
    '%s usa importe original (no su equivalente en COP) y tasa exacta',
    (operationType) => {
      const intencion = intencionDelFormulario(
        modelo({
          operationType,
          originalAmount: 100.25,
          amount: 411025,
          exchangeRate: 4100,
          exchangeRateExact: '4100.000000000001',
        }),
        contexto({ moneda: 'USD', monedaBase: 'COP' }),
      );
      expect(intencion).toMatchObject({ monto: 100.25, tasa: 4100, tasaExacta: '4100.000000000001' });
    },
  );

  it('tarjeta prestada', () => {
    expect(
      intencionDelFormulario(
        modelo({ operationType: 'borrowedCard', counterpartyId: 'persona-1', borrowedCardName: 'MC' }),
        contexto(),
      ),
    ).toMatchObject({ tipo: 'tarjetaPrestada', prestamistaId: 'persona-1', nombreDeTarjeta: 'MC' });
  });

  describe('edicion', () => {
    it('cambiar el monto es una correccion con el reemplazo', () => {
      const intencion = intencionDelFormulario(
        modelo({ id: 'mov-1', amount: 50_000 }),
        contexto({ movimiento: () => original }),
      );
      expect(intencion).toMatchObject({
        tipo: 'correccion',
        originalId: 'mov-1',
        reemplazo: { tipo: 'gasto', monto: 50_000 },
      });
    });

    it('cambiar solo categoria o descripcion es una reclasificacion', () => {
      expect(
        intencionDelFormulario(
          modelo({ id: 'mov-1', description: 'Otro', category: 'Ocio' }),
          contexto({ movimiento: () => original }),
        ),
      ).toEqual({ tipo: 'reclasificacion', movimientoId: 'mov-1', categoria: 'Ocio', descripcion: 'Otro' });
    });

    it('un movimiento desconocido se corrige para que la operacion falle en vez de guardar a medias', () => {
      expect(intencionDelFormulario(modelo({ id: 'otro', amount: 99_000 }), contexto())).toMatchObject({
        tipo: 'correccion',
        originalId: 'otro',
        reemplazo: { monto: 99_000 },
      });
    });

    it('editar solo la descripcion de una pata de transferencia es una reclasificacion', () => {
      expect(
        intencionDelFormulario(
          modelo({ id: 'mov-1', operationType: 'transfer', targetId: 'b', description: 'Nueva' }),
          contexto({ movimiento: () => ({ ...original, movementSubtype: 'transfer' }) }),
        ),
      ).toEqual({ tipo: 'reclasificacion', movimientoId: 'mov-1', categoria: 'Mercado', descripcion: 'Nueva' });
    });

    it('editar solo la categoria de un avance es una reclasificacion', () => {
      expect(
        intencionDelFormulario(
          modelo({ id: 'mov-1', operationType: 'advance', targetId: 'b', category: 'Ocio' }),
          contexto({ movimiento: () => ({ ...original, movementSubtype: 'advance' }) }),
        ),
      ).toMatchObject({ tipo: 'reclasificacion', categoria: 'Ocio' });
    });

    it('cambiar el monto de una transferencia sigue siendo correccion y la operacion la rechaza', () => {
      expect(
        intencionDelFormulario(
          modelo({ id: 'mov-1', operationType: 'transfer', targetId: 'b', amount: 1 }),
          contexto({ movimiento: () => ({ ...original, movementSubtype: 'transfer' }) }),
        ),
      ).toMatchObject({ tipo: 'correccion' });
    });
  });

  it('el texto exacto de la tasa viaja en la intención', () => {
    expect(
      intencionDelFormulario(
        modelo({ originalAmount: 10, exchangeRate: 4000, exchangeRateExact: '4000.000000000001' }),
        contexto({ moneda: 'USD' }),
      ),
    ).toMatchObject({ enDolares: { tasa: 4000, tasaExacta: '4000.000000000001' } });
  });

  it('corregir solo la tasa de un movimiento en dólares genera una corrección', () => {
    const enDolares: Movement = { ...original, originalCurrency: 'USD', originalAmount: 10, exchangeRate: 4000 };
    const sinCambios = modelo({ id: 'mov-1', originalCurrency: 'USD', originalAmount: 10, exchangeRate: 4000 });
    const conOtraTasa = { ...sinCambios, exchangeRate: 4100 };
    const enContexto = contexto({ moneda: 'USD', movimiento: () => enDolares });

    expect(intencionDelFormulario(sinCambios, enContexto)).toMatchObject({ tipo: 'reclasificacion' });
    expect(intencionDelFormulario(conOtraTasa, enContexto)).toMatchObject({
      tipo: 'correccion',
      reemplazo: { enDolares: { tasa: 4100 } },
    });
  });
});

it('convierte cada pata sin confundir los importes de origen y destino', () => {
  expect(
    intencionDelFormulario(
      modelo({
        operationType: 'transfer',
        originalAmount: 100,
        exchangeRate: 4200,
        conversionDestino: { originalAmount: 105, exchangeRate: 4000 },
      }),
      contexto({ moneda: 'EUR', monedaDestino: 'USD' }),
    ),
  ).toMatchObject({
    tipo: 'transferencia',
    monto: 100,
    tasa: 4200,
    monedaDestino: 'USD',
    montoDestino: 105,
    tasaDestino: 4000,
  });
});
it('una tarjeta prestada USD conserva principal y tasa nativos', () => {
  expect(
    intencionDelFormulario(
      modelo({ operationType: 'borrowedCard', originalAmount: 100, exchangeRate: 4000 }),
      contexto({ moneda: 'USD' }),
    ),
  ).toMatchObject({
    tipo: 'tarjetaPrestada',
    monto: 100,
    moneda: 'USD',
    tasa: 4000,
  });
});
