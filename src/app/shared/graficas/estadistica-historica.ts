export type SerieEstadistica =
  | { readonly unidad: 'numero'; readonly valores: readonly (number | null)[] }
  | {
      readonly unidad: 'moneda';
      readonly valores: readonly { readonly valor: number | null; readonly moneda: string }[];
    };

type SinResultado = {
  readonly estado: 'sinDatos' | 'monedasIncompatibles' | 'datosInvalidos' | 'limiteNumerico';
};

interface ContextoDeSerie {
  readonly n: number;
  readonly faltantes: number;
  readonly moneda: string | null;
}

interface MedidaDeDispersion {
  readonly varianza: number;
  readonly desviacion: number;
}

export type DispersionDescriptiva =
  | SinResultado
  | (ContextoDeSerie & {
      readonly estado: 'lista';
      readonly media: number;
      /** Divide por n: describe la dispersión de todos los valores observados. */
      readonly poblacional: MedidaDeDispersion;
      /** Divide por n - 1: corrección muestral; no existe con una sola observación. */
      readonly muestral: MedidaDeDispersion | null;
    });

export const N_MINIMO_REGRESION = 4;

export type RegresionDescriptiva =
  | SinResultado
  | (ContextoDeSerie & { readonly estado: 'muestraInsuficiente'; readonly minimo: number })
  | (ContextoDeSerie & {
      readonly estado: 'lista';
      readonly pendiente: number;
      /** Fracción 0..1; no se define cuando todos los valores observados coinciden. */
      readonly rCuadrado: number | null;
      readonly primero: { readonly indice: number; readonly valor: number };
      readonly ultimo: { readonly indice: number; readonly valor: number };
    });

type Preparada = ContextoDeSerie & {
  readonly estado: 'lista';
  readonly puntos: readonly { readonly indice: number; readonly valor: number }[];
};

function preparar(serie: SerieEstadistica): Preparada | SinResultado {
  const puntos: { indice: number; valor: number }[] = [];
  let moneda: string | null = null;
  for (const [indice, entrada] of serie.valores.entries()) {
    const valor = typeof entrada === 'object' && entrada !== null ? entrada.valor : entrada;
    if (valor === null) continue;
    if (!Number.isFinite(valor)) return { estado: 'datosInvalidos' };

    if (typeof entrada === 'object' && entrada !== null) {
      const codigo = entrada.moneda.trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(codigo)) return { estado: 'datosInvalidos' };
      if (moneda !== null && codigo !== moneda) return { estado: 'monedasIncompatibles' };
      moneda = codigo;
    }
    puntos.push({ indice, valor });
  }
  if (!puntos.length) return { estado: 'sinDatos' };
  return { estado: 'lista', n: puntos.length, faltantes: serie.valores.length - puntos.length, moneda, puntos };
}

/** Welford bivariado: evita restar cuadrados grandes cuando los valores tienen una base común alta. */
function momentos(puntos: Preparada['puntos']) {
  let mediaX = 0;
  let mediaY = 0;
  let sumaX2 = 0;
  let sumaY2 = 0;
  let sumaXY = 0;

  for (const [i, { indice, valor }] of puntos.entries()) {
    const dx = indice - mediaX;
    const dy = valor - mediaY;
    mediaX += dx / (i + 1);
    mediaY += dy / (i + 1);
    sumaX2 += dx * (indice - mediaX);
    sumaY2 += dy * (valor - mediaY);
    sumaXY += dx * (valor - mediaY);
  }

  return { mediaX, mediaY, sumaX2, sumaY2, sumaXY };
}

/** Cero es observado; null no aporta a n; valores no finitos y divisas mezcladas invalidan el cálculo. */
export function resumirDispersion(serie: SerieEstadistica): DispersionDescriptiva {
  const preparada = preparar(serie);
  if (preparada.estado !== 'lista') return preparada;

  const { puntos, n, faltantes, moneda } = preparada;
  const { mediaY, sumaY2 } = momentos(puntos);
  if (!Number.isFinite(mediaY) || !Number.isFinite(sumaY2)) return { estado: 'limiteNumerico' };

  const dispersion = (divisor: number): MedidaDeDispersion => {
    const varianza = Math.max(0, sumaY2) / divisor;
    return { varianza, desviacion: Math.sqrt(varianza) };
  };
  return {
    estado: 'lista',
    n,
    faltantes,
    moneda,
    media: mediaY,
    poblacional: dispersion(n),
    muestral: n > 1 ? dispersion(n - 1) : null,
  };
}

/**
 * Ajuste histórico de mínimos cuadrados. Cada índice representa un periodo calendario ya alineado
 * por el llamador. Conserva los huecos (no imputa null a cero) y no extrapola fuera de la muestra.
 */
export function regresionHistorica(serie: SerieEstadistica): RegresionDescriptiva {
  const preparada = preparar(serie);
  if (preparada.estado !== 'lista') return preparada;

  const { puntos, n, faltantes, moneda } = preparada;
  if (n < N_MINIMO_REGRESION)
    return { estado: 'muestraInsuficiente', n, faltantes, moneda, minimo: N_MINIMO_REGRESION };

  const { mediaX, mediaY, sumaX2, sumaY2, sumaXY } = momentos(puntos);
  if ([mediaX, mediaY, sumaX2, sumaY2, sumaXY].some((suma) => !Number.isFinite(suma)) || sumaX2 <= 0)
    return { estado: 'limiteNumerico' };

  const pendiente = sumaXY / sumaX2;
  const primero = puntos[0].indice;
  const ultimo = puntos[puntos.length - 1].indice;
  const inicial = mediaY + pendiente * (primero - mediaX);
  const final = mediaY + pendiente * (ultimo - mediaX);
  if ([pendiente, inicial, final].some((valor) => !Number.isFinite(valor))) return { estado: 'limiteNumerico' };

  // Dividir por separado evita formar un producto Sxx·Syy potencialmente desbordado.
  const r = sumaY2 > 0 ? sumaXY / Math.sqrt(sumaX2) / Math.sqrt(sumaY2) : null;
  return {
    estado: 'lista',
    n,
    faltantes,
    moneda,
    pendiente,
    rCuadrado: r === null ? null : Math.min(1, Math.max(0, r ** 2)),
    primero: { indice: primero, valor: inicial },
    ultimo: { indice: ultimo, valor: final },
  };
}
