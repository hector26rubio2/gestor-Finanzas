import { NgModel } from '@angular/forms';
import { By } from '@angular/platform-browser';
import type { ApiCardStatementTrace, ApiMovement } from '@core/api';
import { P } from '@core/modelo';
import type { Account } from '@core/state';
import { CashFlow, EconomicEffect, MovementKind } from '@core/utils/movement-kinds';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { describe, expect, it } from 'vitest';
import { InspectorExtractosRegistradosComponent, importeDelExtracto } from './inspector-extractos-registrados';

const CARD: Account = {
  id: 'tarjeta-prueba',
  name: 'Visa ficticia',
  currency: 'COP',
  openingBalance: 0,
  type: 'credit',
};
const RUTA = '/api/v1/cards/tarjeta-prueba/statements';
const M = (amount: string, currency = 'COP') => ({ amount, currency });
const CORTE: ApiCardStatementTrace = {
  id: 'corte-ficticio',
  cardId: CARD.id,
  periodStart: '2026-01-01',
  statementDate: '2026-01-31',
  dueDate: '2026-02-15',
  closingBalance: M('520000'),
  billedAmount: M('340000'),
  minimumPayment: M('65000'),
  confirmedApplied: M('0'),
  uncovered: M('340000'),
  recordedAt: '2026-02-01T15:00:00Z',
  payments: [],
};

const abono = (id: string, cuenta: string, flujo: number, currency = 'COP'): ApiMovement => ({
  id,
  date: '2026-02-03',
  kind: MovementKind.cardPayment,
  effect: EconomicEffect.neutral,
  flow: flujo,
  amount: { base: M('100000'), original: M('100000', currency), rate: '1', rateAsOf: '2026-02-03' },
  links: { card: cuenta },
  linkNames: {},
  origin: 0,
  description: 'Abono ficticio ' + id,
  createdAt: '2026-02-03T13:00:00Z',
  reversalOf: null,
  reversedBy: null,
  purchaseApr: null,
});

function montar(transport: TransportFalso, permisos: string[]) {
  const montado = pruebaRender(InspectorExtractosRegistradosComponent, {
    session: sesionDe()
      .sinCapacidades()
      .conCapacidad(...permisos),
    transport,
  });
  montado.store.organization.set({ id: 'org-prueba', name: 'Organización ficticia' });
  montado.fixture.componentRef.setInput('tarjeta', CARD);
  montado.cambios();
  const el = montado.fixture.nativeElement as HTMLElement;
  const actualiza = async () => {
    montado.cambios();
    await montado.estable();
    montado.cambios();
  };
  const activar = async () => {
    const detalle = el.querySelector('details')!;
    detalle.open = true;
    detalle.dispatchEvent(new Event('toggle'));
    await actualiza();
  };
  const boton = (nombre: string) => [...el.querySelectorAll('button')].find((x) => x.textContent?.trim() === nombre)!;
  const input = (nombre: string, valor: string) => {
    const campo = el.querySelector<HTMLInputElement>('input[name="' + nombre + '"]')!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const enviar = async (clase: string) => {
    const form = el.querySelector<HTMLFormElement>('[data-slot="' + clase + '"]')!;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await actualiza();
  };
  return { ...montado, el, actualiza, activar, boton, input, enviar };
}

describe('Extractos registrados del Inspector', () => {
  it('no pide extractos ni habilita controles sin permiso o con la sección cerrada', async () => {
    const transport = new TransportFalso().responder('GET ' + RUTA, { body: [CORTE] });
    const sin = montar(transport, [P.cuentas.ver]);
    expect(sin.el.querySelector('[data-slot="extractos-registrados"]')).toBeNull();
    expect(transport.peticiones).toHaveLength(0);
    sin.fixture.destroy();

    const con = montar(transport, [P.cuentas.extracto.ver]);
    expect(transport.peticiones).toHaveLength(0);
    await con.activar();
    expect(con.el.querySelector('[data-slot="corte-registrado"]')).not.toBeNull();
    expect(con.boton('Registrar extracto')).toBeUndefined();
    expect(con.boton('Vincular abono existente')).toBeUndefined();
    expect(transport.peticiones.map((x) => x.method + ' ' + x.path)).toEqual(['GET ' + RUTA]);
  });

  it('anula un extracto con motivo y lo muestra como anulado sin más acciones', async () => {
    let anulado = false;
    const transporte = new TransportFalso()
      .responder('GET ' + RUTA, () => ({
        body: [anulado ? { ...CORTE, cancelledAt: '2026-02-04T10:00:00Z', cancellationReason: 'Fecha errada' } : CORTE],
      }))
      .responder('POST ' + RUTA + '/' + CORTE.id + '/cancel', () => {
        anulado = true;
        return { body: CORTE };
      });
    const vista = montar(transporte, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();

    vista.boton('Anular extracto').click();
    await vista.actualiza();
    const motivo = document.querySelector<HTMLInputElement>('input[name="motivo-de-anulacion"]')!;
    motivo.value = 'Fecha errada';
    motivo.dispatchEvent(new Event('input', { bubbles: true }));
    await vista.actualiza();
    [...document.querySelectorAll<HTMLButtonElement>('[role="alertdialog"] button')]
      .find((x) => x.textContent?.trim() === 'Anular extracto')!
      .click();
    await vista.actualiza();
    await vista.actualiza();

    expect(transporte.peticiones.find((x) => x.method === 'POST')?.body).toEqual({ reason: 'Fecha errada' });
    expect(vista.el.querySelector('[data-slot="extracto-anulado"]')?.textContent).toContain('Fecha errada');
    expect(vista.boton('Anular extracto')).toBeUndefined();
  });

  it('conserva el motivo y permite reintentar ante error; solo cierra al confirmar con exito', async () => {
    let intento = 0;
    const transporte = new TransportFalso()
      .responder('GET ' + RUTA, { body: [CORTE] })
      .responder('POST ' + RUTA + '/' + CORTE.id + '/cancel', () =>
        ++intento === 1 ? { error: { status: 409 } } : { body: CORTE },
      );
    const vista = montar(transporte, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();
    vista.boton('Anular extracto').click();
    await vista.actualiza();
    const dialogo = () => document.querySelector('[role="alertdialog"]');
    const confirmar = () =>
      [...dialogo()!.querySelectorAll('button')].find((x) => x.textContent?.trim() === 'Anular extracto')!;
    const motivo = () => dialogo()!.querySelector<HTMLInputElement>('input[name="motivo-de-anulacion"]')!;
    expect(confirmar().disabled).toBe(true);
    confirmar().click();
    expect(intento).toBe(0);
    motivo().value = '  ';
    motivo().dispatchEvent(new Event('input', { bubbles: true }));
    await vista.actualiza();
    expect(confirmar().disabled).toBe(true);
    motivo().value = 'Fecha incorrecta';
    motivo().dispatchEvent(new Event('input', { bubbles: true }));
    await vista.actualiza();
    expect(confirmar().disabled).toBe(false);
    confirmar().click();
    await vista.actualiza();
    expect(dialogo()).not.toBeNull();
    expect(motivo().value).toBe('Fecha incorrecta');
    expect(dialogo()!.querySelector('[role="alert"]')?.textContent?.trim()).toBeTruthy();
    confirmar().click();
    await vista.actualiza();
    await vista.actualiza();
    expect(intento).toBe(2);
    expect(dialogo()).toBeNull();
    expect(transporte.peticiones.filter((p) => p.method === 'POST').map((p) => p.body)).toEqual([
      { reason: 'Fecha incorrecta' },
      { reason: 'Fecha incorrecta' },
    ]);
  });

  it('no ofrece anular un extracto con abonos vigentes', async () => {
    const pago = {
      id: 'v1',
      paymentMovementId: 'm1',
      amountApplied: M('1000'),
      paymentDate: '2026-02-03',
      effectiveDate: '2026-02-03',
      linkedAt: '2026-02-03T10:00:00Z',
    };
    const transporte = new TransportFalso().responder('GET ' + RUTA, { body: [{ ...CORTE, payments: [pago] }] });
    const vista = montar(transporte, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();
    expect(vista.boton('Anular extracto')).toBeUndefined();
  });

  it('limita la edición al formulario activo y vuelve a la lectura al cancelar', async () => {
    const otro = { ...CORTE, id: 'otro-corte' };
    const transporte = new TransportFalso().responder('GET ' + RUTA, { body: [CORTE, otro] });
    const vista = montar(transporte, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();

    vista.boton('Registrar extracto').click();
    await vista.actualiza();
    expect(vista.fixture.componentInstance.editando()).toBe(true);
    expect(vista.el.querySelectorAll('[data-slot="corte-registrado"]:not([hidden])')).toHaveLength(0);
    expect(vista.el.querySelector('[data-slot="acciones-edicion-extracto"]')?.textContent).toContain(
      'Guardar extracto',
    );

    vista.boton('Cancelar').click();
    await vista.actualiza();
    expect(vista.fixture.componentInstance.editando()).toBe(false);
    expect(vista.el.querySelectorAll('[data-slot="corte-registrado"]:not([hidden])')).toHaveLength(2);
    expect(vista.boton('Registrar extracto')).toBeDefined();
    expect(transporte.peticiones.map((p) => p.method)).toEqual(['GET']);
  });

  it('explica el mínimo inválido junto al campo y permite corregirlo sin perder el borrador', async () => {
    const transporte = new TransportFalso()
      .responder('GET ' + RUTA, { body: [] })
      .responder('POST ' + RUTA, { body: CORTE });
    const vista = montar(transporte, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();
    vista.boton('Registrar extracto').click();
    await vista.actualiza();
    for (const [nombre, valor] of [
      ['inicio', CORTE.periodStart],
      ['corte', CORTE.statementDate],
      ['vencimiento', CORTE.dueDate],
      ['saldo', '520000'],
      ['facturado', '340000'],
      ['minimo', '350000'],
    ])
      vista.input(nombre, valor);

    await vista.enviar('formulario-corte-registrado');
    const minimo = vista.el.querySelector<HTMLInputElement>('input[name="minimo"]')!;
    expect(minimo.getAttribute('aria-invalid')).toBe('true');
    expect(minimo.getAttribute('aria-describedby')).toBe('error-extracto-minimo');
    expect(vista.el.querySelector('#error-extracto-minimo')?.textContent).toContain('no puede superar');
    expect(vista.el.querySelector<HTMLInputElement>('input[name="facturado"]')?.value).toBe('340.000');
    expect(transporte.peticiones.filter((p) => p.method === 'POST')).toHaveLength(0);

    vista.input('minimo', '65000');
    await vista.actualiza();
    expect(minimo.hasAttribute('aria-invalid')).toBe(false);
    await vista.enviar('formulario-corte-registrado');
    expect(transporte.peticiones.filter((p) => p.method === 'POST')).toHaveLength(1);
  });

  it('registra los tres importes del extracto sin crear movimientos', async () => {
    let filas: ApiCardStatementTrace[] = [];
    const transport = new TransportFalso()
      .responder('GET ' + RUTA, () => ({ body: filas }))
      .responder('POST ' + RUTA, () => {
        filas = [CORTE];
        return { body: CORTE };
      });
    const vista = montar(transport, [P.cuentas.extracto.ver, P.cuentas.tarjetas.editar]);
    await vista.activar();
    vista.boton('Registrar extracto').click();
    await vista.actualiza();
    for (const [nombre, valor] of [
      ['inicio', CORTE.periodStart],
      ['corte', CORTE.statementDate],
      ['vencimiento', CORTE.dueDate],
      ['saldo', '520000'],
      ['facturado', '340000'],
      ['minimo', '65000'],
    ])
      vista.input(nombre, valor);
    await vista.actualiza();
    await vista.enviar('formulario-corte-registrado');
    expect(vista.el.querySelector('[data-slot="corte-registrado"]')).not.toBeNull();
    expect(transport.peticiones.filter((x) => x.method === 'POST')).toEqual([
      expect.objectContaining({
        path: RUTA,
        body: {
          periodStart: CORTE.periodStart,
          statementDate: CORTE.statementDate,
          dueDate: CORTE.dueDate,
          closingBalance: M('520000'),
          billedAmount: M('340000'),
          minimumPayment: M('65000'),
        },
      }),
    ]);
  });

  it('solo propone la pata de tarjeta correcta y vincula una parte con fecha efectiva separada', async () => {
    const pago = abono('pago-1', CARD.id, CashFlow.inflow);
    const externo = abono('pago-ajeno', 'distinta', CashFlow.inflow);
    const egreso = abono('pata-cuenta', CARD.id, CashFlow.outflow);
    const usd = abono('pago-usd', CARD.id, CashFlow.inflow, 'USD');
    const revertido = { ...abono('revertido', CARD.id, CashFlow.inflow), reversedBy: 'reverso' };
    const items = [pago, externo, egreso, usd, revertido];
    let fila = CORTE;
    const transport = new TransportFalso()
      .responder('GET ' + RUTA, () => ({ body: [fila] }))
      .responder('POST /api/v1/movements/search', {
        body: { items, page: 1, size: 100, total: items.length, totalPages: 1, hasNext: false },
      })
      .responder('POST ' + RUTA + '/' + CORTE.id + '/payments', () => {
        fila = {
          ...CORTE,
          confirmedApplied: M('70000'),
          uncovered: M('270000'),
          payments: [
            {
              id: 'vinculo',
              paymentMovementId: pago.id,
              amountApplied: M('70000'),
              paymentDate: pago.date,
              effectiveDate: '2026-02-04',
              linkedAt: '2026-02-05T14:00:00Z',
            },
          ],
        };
        return { body: fila };
      })
      .responder('GET /api/v1/movements/' + pago.id, { body: pago });
    const vista = montar(transport, [
      P.cuentas.extracto.ver,
      P.cuentas.tarjetas.editar,
      P.movimientos.ver,
      P.movimientos.detalle.ver,
    ]);
    await vista.activar();
    vista.boton('Vincular abono existente').click();
    await vista.actualiza();
    const selector = vista.fixture.debugElement
      .queryAll(By.directive(NgModel))
      .map((e) => e.injector.get(NgModel))
      .find((m) => m.name === 'abono')!;
    for (const id of [externo.id, egreso.id, usd.id, revertido.id]) {
      selector.viewToModelUpdate(id);
      await vista.actualiza();
      expect(vista.el.querySelector('input[name="importe"]')).toBeNull();
    }
    selector.viewToModelUpdate(pago.id);
    await vista.actualiza();
    vista.input('importe', '100001');
    vista.input('fecha', '2026-02-04');
    await vista.enviar('formulario-vincular-abono');
    const importe = vista.el.querySelector<HTMLInputElement>('input[name="importe"]')!;
    expect(importe.getAttribute('aria-describedby')).toBe('error-extracto-importe');
    expect(vista.el.querySelector('#error-extracto-importe')?.textContent).toContain('No superes');
    expect(vista.el.querySelector<HTMLInputElement>('input[name="fecha"]')?.value).toBe('2026-02-04');
    expect(transport.peticiones.some((x) => x.method === 'POST' && x.path.endsWith('/payments'))).toBe(false);
    vista.input('importe', '70000');
    await vista.actualiza();
    expect(importe.hasAttribute('aria-invalid')).toBe(false);
    await vista.enviar('formulario-vincular-abono');
    expect(vista.el.querySelector('[data-slot="abono-vinculado"]')?.textContent).toContain('4/02/2026');
    expect(transport.peticiones.filter((x) => x.method === 'POST')).toEqual([
      expect.objectContaining({ path: '/api/v1/movements/search' }),
      expect.objectContaining({
        path: RUTA + '/' + CORTE.id + '/payments',
        body: { paymentMovementId: pago.id, amountApplied: M('70000'), effectiveDate: '2026-02-04' },
      }),
    ]);
    vista.boton('Ver movimiento').click();
    await vista.actualiza();
    expect(vista.store.inspector()).toEqual({ type: 'movement', id: pago.id });
  });

  it('descarta respuestas demoradas al cambiar de organización', async () => {
    let consultas = 0;
    const transport = new TransportFalso().responder('GET ' + RUTA, () =>
      ++consultas === 1 ? { body: [CORTE], latenciaMs: 25 } : { body: [] },
    );
    const vista = montar(transport, [P.cuentas.extracto.ver]);
    const detalle = vista.el.querySelector('details')!;
    detalle.open = true;
    detalle.dispatchEvent(new Event('toggle'));
    vista.cambios();
    vista.store.organization.set({ id: 'otra-org', name: 'Otra organización ficticia' });
    vista.cambios();
    await new Promise<void>((resolver) => setTimeout(resolver, 45));
    await vista.actualiza();
    expect(consultas).toBe(2);
    expect(vista.el.querySelector('[data-slot="corte-registrado"]')).toBeNull();
  });

  it('valida decimales por moneda sin reinterpretar miles', () => {
    expect(importeDelExtracto('14,20', 'USD')).toEqual(M('14.20', 'USD'));
    expect(importeDelExtracto('-40000', 'COP')).toEqual(M('-40000'));
    expect(importeDelExtracto('14,20', 'COP')).toBeNull();
    expect(importeDelExtracto('1.000,50', 'USD')).toBeNull();
  });
});
