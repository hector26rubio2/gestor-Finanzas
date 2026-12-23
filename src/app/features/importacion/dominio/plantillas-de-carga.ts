import type { Campo, Fila } from '../borrador';

export function contenidoDePlantilla(
  formato: 'csv' | 'json',
  coleccion: string,
  campos: Record<string, Campo>,
  requeridos: readonly string[],
): string {
  if (formato === 'csv') return Object.keys(campos).join(';') + '\r\n';
  const fila: Fila = {};
  for (const [clave, campo] of Object.entries(campos)) {
    if (requeridos.includes(clave) || clave === 'ref') fila[clave] = valorDeEjemplo(clave, campo);
  }
  return enJson({ schemaVersion: 1, [coleccion]: [fila] });
}

export function contenidoDeLoteVacio(tipos: readonly string[]): string {
  return enJson({ schemaVersion: 1, ...Object.fromEntries(tipos.map((tipo) => [tipo, []])) });
}

const enJson = (lote: Fila) => JSON.stringify(lote, null, 2) + '\n';

function valorDeEjemplo(clave: string, campo: Campo) {
  if (campo.enum?.[0] !== undefined) return campo.enum[0];
  if (campo.type === 'integer' || campo.type === 'number') return 0;
  if (campo.type === 'boolean') return false;
  if (campo.type === 'array') return [];
  if (campo['x-ref']) return 'referencia-a-reemplazar';
  if (campo.format === 'date') return '2000-01-01';
  return clave === 'ref' ? 'mi-registro-01' : '';
}

/** Una plantilla de cartera expresa el vínculo, nunca un saldo o una tasa supuestos. */
export function contenidoDePlantillaCartera(formato: 'csv' | 'json', origen: 'tarjeta' | 'deuda' = 'tarjeta'): string {
  const destino: Fila = {
    ref: 'cartera-cargo-reemplazar',
    date: '',
    kind: 'CardBalanceTransfer',
    effect: 'Neutral',
    flow: 'Outflow',
    amount: '',
    currency: '',
    rate: '',
    cardRef: 'tarjeta-destino-reemplazar',
    operationRef: 'cartera-operacion-reemplazar',
    purchaseApr: '',
    installments: '',
    cardBucket: 'BalanceTransfer',
    balanceTransferCutoff: '',
    sourceOutstanding: '',
  };
  const pago: Fila = {
    ref: 'cartera-pago-reemplazar',
    date: '',
    kind: origen === 'tarjeta' ? 'CardPayment' : 'LoanRepayment',
    effect: 'Neutral',
    flow: origen === 'tarjeta' ? 'Inflow' : 'None',
    amount: '',
    currency: '',
    rate: '',
    operationRef: destino['operationRef'],
    ...(origen === 'tarjeta'
      ? { cardRef: 'tarjeta-origen-reemplazar' }
      : { obligationRef: 'deuda-origen-reemplazar', counterpartyRef: 'acreedor-reemplazar' }),
  };
  if (origen === 'deuda') {
    destino['sourcePrincipal'] = '';
    destino['sourceInterest'] = '';
    return enJson({
      schemaVersion: 1,
      people: [],
      cards: [],
      obligations: [
        {
          ref: pago['obligationRef'],
          name: '',
          direction: 'Payable',
          principal: '',
          currency: '',
          counterpartyRef: pago['counterpartyRef'],
          openedOn: '',
          entries: [
            {
              ref: 'cartera-asiento-reemplazar',
              type: 'Payment',
              date: '',
              principalDelta: '',
              interestDelta: '',
              movementRef: pago['ref'],
            },
          ],
        },
      ],
      movements: [destino, pago],
    });
  }
  if (formato === 'json') return enJson({ schemaVersion: 1, cards: [], movements: [destino, pago] });
  const columnas = Object.keys(destino);
  return (
    [columnas.join(';'), ...[destino, pago].map((fila) => columnas.map((campo) => fila[campo] ?? '').join(';'))].join(
      '\r\n',
    ) + '\r\n'
  );
}
