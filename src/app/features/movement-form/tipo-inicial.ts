export function tipoInicial(pedido: string, esEdicion: boolean, movil: boolean): string {
  if (pedido) return pedido;
  return movil && !esEdicion ? 'expense' : '';
}
