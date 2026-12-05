export function contextoDeLienzoFalso(): CanvasRenderingContext2D {
  const degradado = { addColorStop: () => undefined };
  const respuestas: Record<string, unknown> = {
    measureText: () => ({ width: 1 }),
    createLinearGradient: () => degradado,
    createRadialGradient: () => degradado,
    getImageData: () => ({ data: [] }),
    getLineDash: () => [],
  };
  return new Proxy(respuestas, {
    get: (destino, clave: string) => (clave in destino ? destino[clave] : () => undefined),
    set: (destino, clave: string, valor) => {
      destino[clave] = valor;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}
