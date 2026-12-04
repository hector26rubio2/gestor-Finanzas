const RUTA_DE_MOVIMIENTOS = '/api/v1/movements';

function movimientoCreado(pedido, id) {
  return {
    ...pedido,
    id,
    amount: { original: pedido.amount, base: pedido.amount, rate: '1', rateAsOf: pedido.date },
    linkNames: {},
    origin: 1,
    createdAt: new Date().toISOString(),
    reversalOf: null,
    reversedBy: null,
    purchaseApr: null,
  };
}

export function cuerpoCreado(metodo, ruta, texto, id) {
  if (metodo !== 'POST' || ruta !== RUTA_DE_MOVIMIENTOS || !texto) return { id };
  return movimientoCreado(JSON.parse(texto), id);
}
