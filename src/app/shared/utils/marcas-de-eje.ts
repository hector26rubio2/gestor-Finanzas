const PASOS_LIMPIOS = [1, 2, 2.5, 5, 10] as const;

export interface MarcasDeValores {
  min: number;
  max: number;
  interval: number;
}

export function marcasDeValores(minimo: number, maximo: number, marcas = 4): MarcasDeValores | null {
  if (minimo < 0 || maximo <= 0) return null;
  const crudo = maximo / (marcas - 1);
  const magnitud = 10 ** Math.floor(Math.log10(crudo));
  const paso = (PASOS_LIMPIOS.find((limpio) => limpio * magnitud >= crudo) ?? 10) * magnitud;
  return { min: 0, max: paso * (marcas - 1), interval: paso };
}
