import { Component, inject } from '@angular/core';
import { describe, expect, it } from 'vitest';
import type { Account, Movement, Person } from '@core/state';
import { cuotaFija, enPorcentaje, mensualDesdeAnual } from '@core/utils/tasas';
import { addMonthsToIso } from '@core/utils';
import { CARD_BUCKET } from '@core/api';
import {
  CUOTAS_SUPUESTAS,
  TASA_MENSUAL_SUPUESTA_CREDITO,
  saldoTrasCuotas,
  DeudaDeTarjetaSimple,
  DeudaDeTarjetas,
  proyectar,
  type Deuda,
} from '@shared/proyecciones';
import { datosDe } from '@testing/datos-de-prueba';
import { pruebaRender } from '@testing/prueba-render';
import { sesionDe } from '@testing/sesion-de-prueba';
import { TransportFalso } from '@testing/transport-falso';
import { SimuladorDePlanificacion } from './simulador';

@Component({
  selector: 'prueba-simulador-de-planificacion',
  template: '',
  providers: [SimuladorDePlanificacion],
})
class HostSimulador {
  readonly sim = inject(SimuladorDePlanificacion);
}

const TARJETA: Account = {
  id: 'tarjeta-1',
  name: 'Visa',
  type: 'credit',
  currency: 'COP',
  openingBalance: 0,
  annualRate: 26.82,
};
const COMPRA_EN_TARJETA: Movement = {
  id: 'm-compra',
  date: '2026-01-05',
  description: 'Compra grande',
  accountId: 'tarjeta-1',
  category: 'Compras',
  kind: 'expense',
  amount: -2_000_000,
  status: 'confirmed',
};
const BANCO: Person = { id: 'p-banco', name: 'Banco', kind: 'institution', owed: 0, owing: 1_000_000 };

const tasaTarjeta = mensualDesdeAnual(26.82);
const TASA_BANCO = TASA_MENSUAL_SUPUESTA_CREDITO;
/** Lo que queda de la tarjeta viendo solo saldos (sin compras discriminadas). */
const SALDO_TARJETA = 2_000_000;
const SALDO_BANCO = 1_000_000;

// Pin de formato de ids de deuda (ticket 29). En este harness los movimientos de tarjeta
// se resuelven vacíos (TransportFalso responde items: []), así que producción pasa por el
// camino "movimientos resueltos" (DeudaDeTarjetas): todo el saldo total cae en el resto con
// concepto fees (CARD_BUCKET.fees = 2), sin sufijo de tasa en ese segmento. Pinamos ese id
// exacto en lugar de resolverlo con find(!), que podía ocultar roturas de contrato.
const ID_TARJETA = `tarjeta:tarjeta-1:${CARD_BUCKET.fees}`;

describe('SimuladorDePlanificacion: el plan que se le muestra al usuario', () => {
  function montar() {
    return pruebaRender(HostSimulador, {
      session: sesionDe().sinCapacidades(),
      transport: new TransportFalso().responder(/^POST \/api\/v1\/movements\/search/, {
        body: { items: [], hasNext: false },
      }),
      data: datosDe({ accounts: [TARJETA], movements: [COMPRA_EN_TARJETA], people: [BANCO] }),
    }) as { component: HostSimulador; estable(): Promise<void> };
  }

  async function simuladorListo(): Promise<{ sim: SimuladorDePlanificacion; idTarjeta: string }> {
    const { component, estable } = montar();
    await estable();
    const sim = component.sim;
    const idTarjeta = ID_TARJETA;
    // el id pinado debe existir realmente en las deudas del simulador
    expect(sim.deudasReales().map((d) => d.id)).toContain(idTarjeta);
    return { sim, idTarjeta };
  }

  it('arma las deudas de hoy: la tarjeta por saldo y a quien se le debe', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    const deudas = sim.deudasDeHoy();
    expect(deudas).toHaveLength(2);
    expect(deudas[0]).toMatchObject({
      id: idTarjeta,
      grupo: 'tarjeta:tarjeta-1',
      tipo: 'tarjeta',
      saldo: SALDO_TARJETA,
      tasaMensual: tasaTarjeta,
      cuotas: CUOTAS_SUPUESTAS,
    });
    expect(deudas[1]).toMatchObject({
      id: 'persona:p-banco',
      nombre: 'Banco',
      tipo: 'credito',
      saldo: SALDO_BANCO,
      tasaMensual: TASA_BANCO,
    });
    expect(sim.hayDeudas()).toBe(true);
    expect(sim.deudaTotal()).toBe(3_000_000);
  });

  it('con orden por tasa, el abono va primero a la deuda más cara hasta liquidarla', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    sim.orden.set('tasa');
    // un abono que cubre justo el pendiente de la tarjeta tras su cuota del mes 0
    const abonoMensual = saldoTrasCuotas(SALDO_TARJETA, tasaTarjeta, CUOTAS_SUPUESTAS, 1);
    sim.abonoMensual.set(abonoMensual);
    const plan = sim.planDeAbono();
    expect(plan).toHaveLength(2);
    expect(plan[0]).toMatchObject({
      tipo: 'abono',
      mes: 0,
      deudaId: idTarjeta,
      monto: abonoMensual,
    });
    // mes 1: la tarjeta ya está liquidada; sigue el Banco, con el pendiente tras dos cuotas
    const pendienteBancoMes1 = saldoTrasCuotas(SALDO_BANCO, TASA_BANCO, CUOTAS_SUPUESTAS, 2);
    expect(plan[1]).toMatchObject({ tipo: 'abono', mes: 1, deudaId: 'persona:p-banco', monto: pendienteBancoMes1 });
  });

  it('con orden por saldo el abono arranca por la deuda más pequeña, aunque sea más barata', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    sim.orden.set('saldo');
    const abono = saldoTrasCuotas(SALDO_BANCO, TASA_BANCO, CUOTAS_SUPUESTAS, 1);
    sim.abonoMensual.set(abono);
    const plan = sim.planDeAbono();
    expect(plan[0]).toMatchObject({ tipo: 'abono', mes: 0, deudaId: 'persona:p-banco', monto: abono });
    // el Banco quedó liquidado: en el mes 1 retoma la tarjeta
    expect(plan[1]).toMatchObject({ tipo: 'abono', mes: 1, deudaId: idTarjeta, monto: abono });
    expect(plan[2]).toMatchObject({ tipo: 'abono', mes: 2, deudaId: idTarjeta });
  });

  it('con un abono mucho mayor que el saldo, cada deuda recibe una vez su pendiente', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    sim.abonoMensual.set(50_000_000);
    const plan = sim.planDeAbono();
    expect(plan).toHaveLength(2);
    expect(plan[0]).toMatchObject({
      mes: 0,
      deudaId: idTarjeta,
      monto: saldoTrasCuotas(SALDO_TARJETA, tasaTarjeta, CUOTAS_SUPUESTAS, 1),
    });
    expect(plan[1]).toMatchObject({
      mes: 0,
      deudaId: 'persona:p-banco',
      monto: saldoTrasCuotas(SALDO_BANCO, TASA_BANCO, CUOTAS_SUPUESTAS, 1),
    });
  });

  it('sin abono mensual no hay plan de abonos y el escenario cae al base', async () => {
    const { sim } = await simuladorListo();
    expect(sim.planDeAbono()).toEqual([]);
    expect(sim.palancas()).toEqual([]);
  });

  it('una deuda excluida sale del plan y del total', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    sim.alternarDeuda('persona:p-banco', false);
    expect(sim.deudasDeHoy().map((d) => d.id)).toEqual([idTarjeta]);
    sim.abonoMensual.set(800_000);
    expect(sim.planDeAbono().some((p) => p.tipo === 'abono' && p.deudaId === 'persona:p-banco')).toBe(false);
    expect(sim.deudaTotal()).toBe(2_000_000);
    // volver a incluirla la regresa
    sim.alternarDeuda('persona:p-banco', true);
    expect(sim.deudasDeHoy()).toHaveLength(2);
  });

  it('un ajuste de saldo entra al plan en lugar de la deuda original', async () => {
    const { sim } = await simuladorListo();
    sim.ajustar('persona:p-banco', { saldo: 0 });
    expect(sim.deudasDeHoy().find((d) => d.id === 'persona:p-banco')?.saldo).toBe(0);
    sim.abonoMensual.set(800_000);
    expect(sim.planDeAbono().some((p) => p.tipo === 'abono' && p.deudaId === 'persona:p-banco')).toBe(false);
  });

  it('el ajuste de una hipotética cambia la deuda misma, sin registros de ajuste', async () => {
    const { sim } = await simuladorListo();
    sim.agregarDeuda();
    const [hipotetica] = sim.hipoteticas();
    expect(hipotetica).toMatchObject({
      saldo: 1_000_000,
      tasaMensual: 2.5,
      cuotas: CUOTAS_SUPUESTAS,
      tipo: 'hipotetica',
    });
    sim.ajustar(hipotetica.id, { saldo: 400_000 });
    expect(sim.hipoteticas()[0].saldo).toBe(400_000);
    expect(sim.ajustes()[hipotetica.id]).toBeUndefined();
    sim.renombrarHipotetica(hipotetica.id, 'Vacaciones');
    expect(sim.hipoteticas()[0].nombre).toBe('Vacaciones');
    sim.quitarHipotetica(hipotetica.id);
    expect(sim.hipoteticas()).toEqual([]);
  });

  it('una compra figurada entra al escenario con su cuota y su serie', async () => {
    const { sim } = await simuladorListo();
    sim.compraMonto.set(1_500_000);
    sim.compraCuotas.set(12);
    const compra = sim.compra();
    expect(compra).toMatchObject({
      id: 'compra:simulada',
      tipo: 'hipotetica',
      saldo: 1_500_000,
      tasaMensual: 2.5,
      desdeMes: 0,
    });
    expect(compra?.nombre).not.toBe('');
    expect(sim.cuotaDeLaCompra()).toBe(Math.round(cuotaFija(1_500_000, enPorcentaje(2.5), 12)));
    expect(sim.deudaTotal()).toBe(4_500_000);
    const serie = sim.serieDeLaCompra();
    expect(serie).not.toBeNull();
    expect(serie?.inicio).toBe(0);
  });

  it('los eventos del escenario se convierten en palancas y se pueden editar', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    sim.agregarEvento('abono');
    sim.agregarEvento('tasa');
    const eventos = sim.eventos();
    expect(eventos).toHaveLength(2);
    expect(eventos[0]).toMatchObject({ tipo: 'abono', mes: 3, monto: 500_000, deudaId: idTarjeta });
    expect(eventos[1]).toMatchObject({ tipo: 'tasa', mes: 3, deudaId: idTarjeta });
    // la tasa del evento baja medio punto sobre la deuda elegida
    expect(eventos[1]).toMatchObject({ tasaMensual: Math.max(0, tasaTarjeta - 0.5) });
    expect(
      sim
        .palancas()
        .filter((p) => p.tipo === 'tasa')
        .map((p) => (p.tipo === 'tasa' ? p.mes : -1)),
    ).toContain(3);

    sim.editarEvento(eventos[0].id, { mes: 5, monto: 250_000 });
    sim.editarEvento(eventos[1].id, { deudaId: 'persona:p-banco' });
    expect(sim.eventos()[0]).toMatchObject({ mes: 5, monto: 250_000 });
    expect(sim.eventos()[1]).toMatchObject({ deudaId: 'persona:p-banco' });

    sim.quitarEvento(eventos[0].id);
    expect(sim.eventos()).toHaveLength(1);
  });

  it('un evento de abono aterriza exactamente donde el oráculo (proyectar) lo pone: pin de mes 3 @ 500k', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    // eventos aislados: sin plan de abonos y sin otros ajustes
    expect(sim.abonoMensual()).toBe(0);
    const serieAntes = sim.escenario().deudas.find((d) => d.id === idTarjeta)!;
    const bancoAntes = sim.escenario().deudas.find((d) => d.id === 'persona:p-banco')!;

    sim.agregarEvento('abono');
    sim.editarEvento(sim.eventos()[0].id, { mes: 3, monto: 500_000 });
    expect(sim.eventos()[0]).toMatchObject({ tipo: 'abono', mes: 3, monto: 500_000 });

    const serieDespues = sim.escenario().deudas.find((d) => d.id === idTarjeta)!;
    const bancoDespues = sim.escenario().deudas.find((d) => d.id === 'persona:p-banco')!;

    // ---- Oráculo: la MISMA `proyectar` que consume producción (amortizacion.simularDeuda),
    // con la deuda de entrada idéntica a la que arma el simulador y la palanca del evento.
    // La fila de saldo de una deuda no depende del flujo, así que el flujo es neutro aquí.
    const deudaDelOraculo: Deuda = {
      id: idTarjeta,
      nombre: 'Visa',
      tipo: 'tarjeta',
      saldo: SALDO_TARJETA,
      tasaMensual: tasaTarjeta,
      cuotas: CUOTAS_SUPUESTAS,
    };
    const flujoNeutro = { ingresoMensual: 0, gastoMensual: 0, recorteDeGasto: 0, metaDeAhorro: 0 };
    // pin de la serie base: sin eventos, el simulador y el oráculo coinciden exactamente
    const baseDelOraculo = proyectar([deudaDelOraculo], [], flujoNeutro, serieAntes.saldo.length);
    const serieBaseDelOraculo = baseDelOraculo.deudas[0];
    expect(serieAntes.saldo).toEqual(serieBaseDelOraculo.saldo);
    expect(serieAntes.interes).toEqual(serieBaseDelOraculo.interes);

    // pin de la serie con el evento mes 3 @ 500_000
    const oraculo = proyectar(
      [deudaDelOraculo],
      [{ tipo: 'abono', id: 'evento-pin', deudaId: idTarjeta, mes: 3, monto: 500_000 }],
      flujoNeutro,
      serieAntes.saldo.length,
    );
    const serieOraculo = oraculo.deudas[0];
    expect(serieDespues.saldo).toEqual(serieOraculo.saldo);
    expect(serieDespues.abonos).toEqual(serieOraculo.abonos);
    expect(sim.escenario().deudas.find((d) => d.id === idTarjeta)!.interes).toEqual(serieOraculo.interes);

    // exactos derivados del oráculo:
    // 1) el abono se registra exactamente en el mes 3, una única vez
    expect(serieAntes.abonos[3]).toBe(0);
    expect(serieDespues.abonos[3]).toBe(500_000);
    expect(serieDespues.abonos.filter((v) => v !== 0)).toEqual([500_000]);
    // 2) cero cambio en los meses no afectados (antes del abono) y en la persona ajena
    expect(serieDespues.saldo.slice(0, 3)).toEqual(serieAntes.saldo.slice(0, 3));
    expect(serieDespues.interes.slice(0, 4)).toEqual(serieAntes.interes.slice(0, 4));
    expect(bancoDespues.saldo).toEqual(bancoAntes.saldo);
    // 3) del mes 3 en adelante el desplazamiento del saldo compone con la tasa: el oráculo
    //    reutiliza la misma evolución de pendiente (cuota fija, interés sobre el pendiente,
    //    el abono sale al final del mes), así que la diferencia exacta es 500_000·(1+t)^(m−3)
    //    — pinnada bit-exacto contra las series del oráculo arriba; aquí el pin numérico
    //    queda a ±0.01 por el redondeo por mes del oráculo (honestidad: eso es propiedad del
    //    oráculo, no del SUT).
    for (let mes = 3; mes < serieAntes.saldo.length; mes++) {
      if (serieDespues.saldo[mes] > 0 && serieAntes.saldo[mes] > 0) {
        const desplzamiento = 500_000 * (1 + tasaTarjeta / 100) ** (mes - 3);
        expect(serieDespues.saldo[mes]).toBeCloseTo(serieAntes.saldo[mes] - desplzamiento, 1);
      }
    }
    // y los meses donde el pendiente ya no cubre el abono siguen el oráculo (liquidación anticipada)
    for (let mes = 3; mes < serieAntes.saldo.length; mes++) {
      if (serieAntes.saldo[mes] <= 500_005 && serieAntes.saldo[mes] > 0) {
        expect(serieDespues.saldo[mes]).toBe(0);
      }
    }
    expect(serieDespues.saldo.length).toBe(serieOraculo.saldo.length);
    // el ahorro de interés del escenario (solo la tarjeta cambia) es exactamente el del oráculo
    const ahorroInteresOraculo = baseDelOraculo.interesTotal - oraculo.interesTotal;
    const redondear = (valor: number) => Math.round(valor * 100) / 100;
    expect(sim.escenario().interesTotal).toBe(
      redondear(
        serieAntes.interes.reduce((s, v) => s + v, 0) +
          bancoAntes.interes.reduce((s, v) => s + v, 0) -
          ahorroInteresOraculo,
      ),
    );
  });

  it('el escenario con plan compara contra el base: menos interés y cuota para liquidar', async () => {
    const { sim, idTarjeta } = await simuladorListo();
    const abono = saldoTrasCuotas(SALDO_TARJETA, tasaTarjeta, CUOTAS_SUPUESTAS, 1);
    sim.abonoMensual.set(abono);
    expect(sim.cuotaDelPrimerMes()).toBeGreaterThan(0);
    expect(sim.interesAhorrado()).toBeGreaterThan(0);
    expect(Math.round(sim.base().interesTotal)).toBeGreaterThan(sim.escenario().interesTotal);
    // cuota que necesitaría cada deuda para liquidar en la fecha sin deudas elegida
    expect(sim.cuotaNecesaria()).toBe(
      Math.round(
        sim
          .deudasDelEscenario()
          .reduce((suma, d) => suma + cuotaFija(d.saldo, enPorcentaje(d.tasaMensual), sim.mesesAlObjetivo()), 0),
      ),
    );
    expect(sim.mesesAlObjetivo()).toBe(24);
    expect(
      sim
        .planDeAbono()
        .filter((p) => p.tipo === 'abono')
        .some((p) => p.deudaId === idTarjeta),
    ).toBe(true);
  });

  it('guarda la proyección conciliada por mes en vez de regenerar sus saldos', async () => {
    const { sim } = await simuladorListo();
    const instantanea = {
      mesesDeProyeccion: ['2026-12', '2027-01'],
      saldoTotal: [190_000, 120_000],
      ahorroAcumulado: [],
      flujoLibre: [],
    };
    sim.guardarEscenario('Conciliado', instantanea);
    expect(sim.escenariosGuardados()[0]).toMatchObject(instantanea);
    const estado = sim.estado();
    sim.quitarEscenario(sim.escenariosGuardados()[0].id);
    sim.restaurar(estado);
    expect(sim.escenariosGuardados()[0]).toMatchObject(instantanea);
  });
  it('guarda y quita escenarios guardados para compararlos', async () => {
    const { sim } = await simuladorListo();
    sim.guardarEscenario('  Agresivo  ');
    expect(sim.escenariosGuardados()).toHaveLength(1);
    expect(sim.escenariosGuardados()[0].nombre).toBe('Agresivo');
    expect(sim.escenariosAComparar().map((e) => e.id)).toEqual(['actual', 'base', sim.escenariosGuardados()[0].id]);
    const json = sim.estado();
    sim.quitarEscenario(sim.escenariosGuardados()[0].id);
    expect(sim.escenariosGuardados()).toHaveLength(0);
    expect((JSON.parse(json) as { escenariosGuardados: unknown[] }).escenariosGuardados).toHaveLength(1);
  });

  it('alternar un escenario lo oculta de la comparación sin borrarlo', async () => {
    const { sim } = await simuladorListo();
    sim.guardarEscenario('Agresivo');
    const id = sim.escenariosGuardados()[0].id;
    sim.alternarEscenario(id);
    expect(sim.escenariosGuardados()).toHaveLength(1);
    expect(sim.escenariosDisponibles().map((e) => e.id)).toContain(id);
    expect(sim.escenariosAComparar().map((e) => e.id)).not.toContain(id);
    sim.alternarEscenario(id);
    expect(sim.escenariosAComparar().map((e) => e.id)).toContain(id);
  });

  it('la pestana de deudas no se alarga por una meta a 50 anios', async () => {
    const { sim } = await simuladorListo();
    sim.metaFecha.set(addMonthsToIso(sim.hoy(), 600));
    sim.pestana.set('Deudas');
    expect(sim.meses()).toBeLessThanOrEqual(15);
    expect(sim.escenario().meses).toBeLessThanOrEqual(15);
    sim.pestana.set('Vacaciones');
    expect(sim.meses()).toBe(600);
  });

  it('el aporte necesario descuenta el ahorro inicial y nunca baja de cero', async () => {
    const { sim } = await simuladorListo();
    const meses = sim.mesesAlaMeta();
    sim.metaMonto.set(meses * 1_000_000);
    expect(sim.aporteNecesarioMeta()).toBe(1_000_000);
    sim.metaAhorroInicial.set(meses * 400_000);
    expect(sim.aporteNecesarioMeta()).toBe(600_000);
    sim.metaAhorroInicial.set(sim.metaMonto() * 2);
    expect(sim.aporteNecesarioMeta()).toBe(0);
  });

  it('restablecer borra todo el armado manual del usuario', async () => {
    const { sim } = await simuladorListo();
    sim.abonoMensual.set(900_000);
    sim.recorte.set(30);
    sim.ajustar('persona:p-banco', { saldo: 500_000 });
    sim.alternarDeuda('persona:p-banco', false);
    sim.agregarDeuda();
    sim.agregarEvento('abono');
    sim.compraMonto.set(300_000);
    sim.metaMonto.set(5_000_000);
    sim.metaAhorroInicial.set(1_000_000);
    sim.inversionAporte.set(100_000);

    sim.restablecer();

    expect(sim.abonoMensual()).toBe(0);
    expect(sim.recorte()).toBe(0);
    expect(sim.ajustes()).toEqual({});
    expect(sim.excluidas().size).toBe(0);
    expect(sim.compraMonto()).toBe(0);
    expect(sim.metaMonto()).toBe(0);
    expect(sim.metaAhorroInicial()).toBe(0);
    expect(sim.inversionAporte()).toBe(0);
  });

  it('etiquetar el flujo: los cambios entran y salen del escenario', async () => {
    const { sim } = await simuladorListo();
    sim.agregarCambio('ingreso');
    sim.agregarCambio('gasto');
    const [ingreso, gasto] = sim.cambiosDeFlujo();
    expect(ingreso).toMatchObject({ tipo: 'ingreso', monto: 200_000, desde: 1, hasta: null });
    expect(gasto).toMatchObject({ tipo: 'gasto', monto: 200_000 });
    sim.editarCambio(ingreso.id, { monto: 300_000, desde: 3 });
    expect(sim.cambiosDeFlujo()[0]).toMatchObject({ monto: 300_000, desde: 3 });
    sim.quitarCambio(ingreso.id);
    expect(sim.cambiosDeFlujo()).toHaveLength(1);
  });

  it('restablecer también vuelve el orden de abono a la tasa, como parte del armado del plan', async () => {
    const { sim } = await simuladorListo();
    sim.orden.set('saldo');
    sim.restablecer();
    expect(sim.orden()).toBe('tasa');
  });

  it('al salir y volver a la pantalla el estado se recupera del guardado', async () => {
    const { sim } = await simuladorListo();
    sim.abonoMensual.set(900_000);
    sim.orden.set('saldo');
    sim.recorte.set(30);
    sim.compraMonto.set(700_000);
    sim.compraMes.set(6);
    const guardado = sim.estado();

    sim.restaurar(null);
    expect(sim.abonoMensual()).toBe(0);
    expect(sim.orden()).toBe('tasa');
    expect(sim.compraMonto()).toBe(0);

    sim.restaurar(guardado);
    expect(sim.abonoMensual()).toBe(900_000);
    expect(sim.orden()).toBe('saldo');
    expect(sim.recorte()).toBe(30);
    expect(sim.compraMonto()).toBe(700_000);
    expect(sim.compraMes()).toBe(6);
  });

  it('guarda y recupera las metas adicionales y el reparto con el plan sin duplicarlas', async () => {
    const { sim } = await simuladorListo();
    sim.borradorReparto.update((b) => ({ ...b, colchon: 150000, tope: 60000, peso: 65 }));
    sim.metasReparto.update((lista) => [
      ...lista,
      {
        id: 'universidad',
        nombre: 'Universidad',
        destino: 'compra',
        objetivo: 1500000,
        aporte: 150000,
        mesDeUso: '2027-09',
      },
    ]);
    const guardado = sim.estado();
    sim.restaurar(null);
    expect(sim.metasReparto().filter((m) => m.nombre)).toEqual([]);
    sim.restaurar(guardado);
    expect(sim.borradorReparto()).toMatchObject({ colchon: 150000, tope: 60000, peso: 65 });
    expect(sim.metasReparto().filter((m) => m.nombre)).toEqual([
      {
        id: 'universidad',
        nombre: 'Universidad',
        destino: 'compra',
        objetivo: 1500000,
        aporte: 150000,
        mesDeUso: '2027-09',
      },
    ]);
  });

  it('un guardado que no se entiende deja el simulador limpio en vez de romperlo', async () => {
    const { sim } = await simuladorListo();
    sim.abonoMensual.set(900_000);
    sim.restaurar('{truncado');
    expect(sim.abonoMensual()).toBe(0);
    expect(sim.escenariosGuardados()).toEqual([]);
  });
});

// Pin de contrato de ids de deuda (ticket 29): los dos caminos del puerto de deuda producen
// formatos distintos y ambos son pinnables porque los inputs son deterministas.
describe('formato de ids del puerto de deuda (pin del ticket 29)', () => {
  it('camino saldoTotal (sin movimientos resueltos): el id es el identificador de la cuenta', () => {
    const deuda = DeudaDeTarjetaSimple({ tarjeta: TARJETA, saldo: SALDO_TARJETA, movimientos: [] });
    expect(deuda.id).toBe('tarjeta:tarjeta-1');
    expect(deuda.tasaMensual).toBe(tasaTarjeta);
  });

  it('camino movimientos resueltos (los specs del simulador): con movimientos vacíos el total cae al resto de fees', () => {
    const deudas = DeudaDeTarjetas({
      tarjeta: TARJETA,
      saldoTotal: SALDO_TARJETA,
      movimientos: [],
      etiqueta: (concepto) => `concepto:${concepto}`,
    });
    expect(deudas.map((d) => d.id)).toEqual([`tarjeta:tarjeta-1:${CARD_BUCKET.fees}`]);
    expect(deudas[0].grupo).toBe('tarjeta:tarjeta-1');
    expect(deudas[0].saldo).toBe(SALDO_TARJETA);
  });
});
