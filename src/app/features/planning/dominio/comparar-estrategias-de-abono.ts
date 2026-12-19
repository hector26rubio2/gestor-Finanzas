import { planDeAbonos, proyectar, type Deuda, type Flujo } from '@shared/proyecciones';

import { simularExtractosDeTarjeta, type TarjetaDelReparto } from './simular-extractos-de-tarjeta';

const flujoVacio: Flujo = { ingresoMensual: 0, gastoMensual: 0, recorteDeGasto: 0, metaDeAhorro: 0 };
const redondear = (n: number) => Math.round(n * 100) / 100;

export function compararEstrategiasDeAbono(
  deudas: readonly Deuda[],
  saldosBase: readonly number[],
  abono: number | readonly number[],
  pesoTasa: number,
  periodos: readonly string[] = [],
  tarjetas: readonly TarjetaDelReparto[] = [],
) {
  const meses = saldosBase.length;
  const presupuesto = saldosBase.map((_, i) => {
    const monto = typeof abono === 'number' ? abono : (abono[i] ?? 0);
    return Number.isFinite(monto) ? Math.max(0, redondear(monto)) : 0;
  });
  if (!deudas.length || !meses || !presupuesto.some(Boolean)) return [];
  const peso = Number.isFinite(pesoTasa) ? Math.min(100, Math.max(0, pesoTasa)) : 50;
  const modelos = tarjetas.filter((t) => periodos.includes(t.primerMes));
  const deUnaTarjeta = (id: string, tarjeta: TarjetaDelReparto) =>
    id === 'tarjeta:' + tarjeta.id || id.startsWith('tarjeta:' + tarjeta.id + ':');
  const exacta = (id: string) => modelos.some((t) => deUnaTarjeta(id, t));
  const partidas = deudas.map((d) => {
    const tarjeta = modelos.find((t) => deUnaTarjeta(d.id, t));
    return tarjeta ? { ...d, desdeMes: periodos.indexOf(tarjeta.primerMes), saldoDesdeInicio: true } : d;
  });
  const base = proyectar(partidas, [], flujoVacio, meses);
  const observadas = (todos: ReturnType<typeof proyectar>, palancas: ReturnType<typeof planDeAbonos>) =>
    modelos
      .map((t) => {
        const inicio = periodos.indexOf(t.primerMes);
        const montos = Array.from({ length: meses - inicio }, (_, i) =>
          palancas.reduce(
            (total, p) =>
              p.tipo === 'abono' && p.mes === i + inicio && deUnaTarjeta(p.deudaId, t) ? total + p.monto : total,
            0,
          ),
        );
        return {
          ...t,
          inicio,
          extractos: simularExtractosDeTarjeta(t, montos),
          descartada: !todos.deudas.some((d) => deUnaTarjeta(d.id, t)),
        };
      })
      .filter((t) => !t.descartada);
  const baseNativa = observadas(base, []);
  const flujoDelMes = (p: ReturnType<typeof proyectar>, detalle: ReturnType<typeof observadas>, i: number) =>
    p.deudas.filter((d) => !exacta(d.id)).reduce((s, d) => s + d.capital[i] + d.interes[i] + d.abonos[i], 0) +
    detalle.reduce((s, t) => {
      const e = t.extractos[i - t.inicio];
      return s + (e ? e.minimo + e.aplicado : 0);
    }, 0);
  const interesDe = (p: ReturnType<typeof proyectar>, detalle: ReturnType<typeof observadas>) =>
    redondear(
      p.deudas.filter((d) => !exacta(d.id)).reduce((s, d) => s + d.interesTotal, 0) +
        detalle.reduce((s, t) => s + t.extractos.reduce((total, e) => total + e.intereses, 0), 0),
    );
  const saldoDe = (p: ReturnType<typeof proyectar>, detalle: ReturnType<typeof observadas>) =>
    Array.from({ length: meses }, (_, i) =>
      redondear(
        p.deudas.filter((d) => !exacta(d.id)).reduce((s, d) => s + d.saldo[i], 0) +
          detalle.reduce(
            (s, t) => s + (t.extractos[i - t.inicio]?.saldo ?? t.compras.reduce((n, c) => n + c.pendiente, 0)),
            0,
          ),
      ),
    );

  const tasa = presupuesto.map((m) => redondear((m * peso) / 100));
  return (
    [
      ['tasa', presupuesto, 0],
      ['saldo', 0, presupuesto],
      ['mixto', tasa, presupuesto.map((m, i) => redondear(m - tasa[i]))],
    ] as const
  ).map(([id, porTasa, porSaldo]) => {
    const primeros = planDeAbonos(partidas, flujoVacio, meses, porTasa, 'tasa');
    const segundos = planDeAbonos(partidas, flujoVacio, meses, porSaldo, 'saldo', primeros);
    const proyeccion = proyectar(partidas, [...primeros, ...segundos], flujoVacio, meses);
    const detalle = observadas(proyeccion, [...primeros, ...segundos]);
    const saldoPorMes = saldoDe(proyeccion, detalle);
    const basePorMes = saldoDe(base, baseNativa);
    const interes = interesDe(proyeccion, detalle);
    const final = saldoPorMes.findIndex((s) => s <= 0.005);
    let diferencia = 0;
    const liquidez = saldosBase.map((saldo, i) => {
      diferencia = redondear(diferencia + flujoDelMes(base, baseNativa, i) - flujoDelMes(proyeccion, detalle, i));
      return redondear(saldo + diferencia);
    });
    const primerosDestinos = new Set(
      [...primeros, ...segundos].flatMap((p) => {
        if (p.tipo !== 'abono' || p.mes !== 0) return [];
        return [deudas.find((d) => d.id === p.deudaId)?.nombre ?? p.deudaId];
      }),
    );
    return {
      id,
      liquidez,
      saldoPorMes,
      basePorMes,
      piso: Math.min(...liquidez),
      detalle,
      interes,
      ahorro: redondear(interesDe(base, baseNativa) - interes),
      saldoFinal: saldoPorMes.at(-1) ?? 0,
      mesSinDeudas: final < 0 ? null : final,
      primerosDestinos: [...primerosDestinos],
    };
  });
}
