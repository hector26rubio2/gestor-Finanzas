export function tipoInicial(pedido: string, esEdicion: boolean): string {
  if (pedido) return pedido;
  return esEdicion ? '' : 'expense';
}
