import { CARD_BUCKET, type CardBucket } from '@core/api';
import { fraccionMensualDesdeEA } from '@core/utils/tasas';
import { aplicarAbono, saldosPorConcepto, type CompraPendiente } from '@shared/tarjetas';

export interface TarjetaDelReparto {
  readonly id: string;
  readonly nombre: string;
  readonly moneda: string;
  readonly primerMes: string;
  readonly compras: readonly CompraPendiente[];
  readonly prioridad: readonly CardBucket[];
  readonly tasa?: number;
  readonly manejo: number;
}

const desdeCentavos = (n: number) => n / 100;
const centavos = (n: number) => Math.round(Math.max(0, n) * 100);

export function simularExtractosDeTarjeta(tarjeta: TarjetaDelReparto, abonos: readonly number[]) {
  const compras = tarjeta.compras.map((compra) => ({ ...compra }));
  const tasaDe = (compra: CompraPendiente) =>
    compra.tasaAnual ??
    (compra.concepto === CARD_BUCKET.zeroRatePurchases || compra.concepto === CARD_BUCKET.singleInstallmentPurchases
      ? 0
      : tarjeta.tasa);
  return abonos.map((pedido) => {
    let capital = 0;
    let intereses = 0;
    let datosIncompletos = false;
    for (const compra of compras) {
      if (compra.pendiente <= 0) continue;
      const anual = tasaDe(compra);
      if (anual === undefined || !Number.isFinite(anual) || anual < 0) datosIncompletos = true;
      else intereses += centavos(compra.pendiente * fraccionMensualDesdeEA(anual));
      const pago = Math.min(centavos(compra.pendiente), centavos(compra.cuotaDelMes));
      compra.pendiente = desdeCentavos(centavos(compra.pendiente) - pago);
      capital += pago;
    }
    const cupo = Math.max(0, pedido);
    // Misma asignación por concepto/antigüedad que el detalle de la tarjeta.
    const reparto = aplicarAbono(
      saldosPorConcepto(
        compras.filter((c) => c.pendiente > 0),
        tarjeta.prioridad,
      ),
      cupo,
      tarjeta.prioridad.length === 0,
    );
    let aplicado = 0;
    for (const parte of reparto) {
      let restante = centavos(parte.aplicado);
      const elegibles = compras
        .filter((c) => c.concepto === parte.concepto && c.pendiente > 0)
        .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
      for (const compra of elegibles) {
        const baja = Math.min(restante, centavos(compra.pendiente));
        compra.pendiente = desdeCentavos(centavos(compra.pendiente) - baja);
        restante -= baja;
        aplicado += baja;
      }
    }
    return {
      minimo: desdeCentavos(capital + intereses + centavos(tarjeta.manejo)),
      capital: desdeCentavos(capital),
      intereses: desdeCentavos(intereses),
      manejo: tarjeta.manejo,
      aplicado: desdeCentavos(aplicado),
      sinAplicar: desdeCentavos(centavos(cupo) - aplicado),
      saldo: desdeCentavos(compras.reduce((t, c) => t + centavos(c.pendiente), 0)),
      datosIncompletos,
      reparto: reparto.filter((p) => p.aplicado > 0),
    };
  });
}

export function simularAbonoEnMoneda(
  tarjeta: TarjetaDelReparto,
  periodos: readonly string[],
  mes: string,
  pedido: number,
  origen: { moneda: string; disponible: number } | undefined,
) {
  const inicio = periodos.indexOf(tarjeta.primerMes);
  const indice = periodos.indexOf(mes) - inicio;
  if (inicio < 0 || indice < 0 || indice >= periodos.length - inicio) return null;
  const monto = Number.isFinite(pedido) ? centavos(pedido) : 0;
  const disponible =
    origen?.moneda === tarjeta.moneda && Number.isFinite(origen.disponible) ? centavos(origen.disponible) : 0;
  const sinAbonos = periodos.slice(inicio).map(() => 0);
  const base = simularExtractosDeTarjeta(tarjeta, sinAbonos);
  // Con un solo saldo actual no se supone un ingreso futuro ni pagos previos desde otra cuenta.
  const minimosHastaElMes = base.slice(0, indice + 1).reduce((suma, extracto) => suma + centavos(extracto.minimo), 0);
  const maximo = base.slice(0, indice + 1).some((extracto) => extracto.datosIncompletos)
    ? 0
    : Math.min(Math.max(0, disponible - minimosHastaElMes), centavos(base[indice].saldo));
  const abonos = sinAbonos.map((_, i) => (i === indice ? desdeCentavos(Math.min(maximo, monto)) : 0));
  const propuesta = simularExtractosDeTarjeta(tarjeta, abonos);
  return {
    base: base[indice],
    propuesta: propuesta[indice],
    siguienteBase: base[indice + 1],
    siguiente: propuesta[indice + 1],
    faltanteMinimos: desdeCentavos(Math.max(0, minimosHastaElMes - disponible)),
    faltanteAbono: desdeCentavos(monto - centavos(propuesta[indice].aplicado)),
    saldoOrigen: desdeCentavos(
      disponible - Math.min(disponible, minimosHastaElMes) - centavos(propuesta[indice].aplicado),
    ),
  };
}
