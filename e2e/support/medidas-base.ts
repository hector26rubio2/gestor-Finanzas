export type Medida = 'desbordePagina' | 'tablasDesbordadas' | 'objetivosChicos' | 'textoChico' | 'cls';

export interface MedidasDePantalla {
  desbordePagina: boolean;
  tablasDesbordadas: number;
  objetivosChicos: number | null;
  textoChico: number;
  cls: number;
}

export type Culpables = Record<Exclude<Medida, 'cls'>, string[]>;

export type MedidasConCulpables = MedidasDePantalla & { culpables: Culpables };

export type LineaBase = Record<string, MedidasDePantalla>;

export interface Cambio {
  medida: Medida;
  base: string;
  actual: string;
}

export interface Veredicto {
  regresiones: Cambio[];
  mejoras: Cambio[];
}

export const TOLERANCIA_CLS = 0.02;
export const MAXIMO_CULPABLES = 5;

export const claveDeBase = (ruta: string, ancho: number): string => `${ruta}@${ancho}`;

export const redondearCls = (valor: number): number => Math.round(valor * 1000) / 1000;

const CONTEOS = ['tablasDesbordadas', 'objetivosChicos', 'textoChico'] as const;

const mostrar = (valor: number | boolean | null): string => (valor === null ? 'n/a' : String(valor));

export function comparar(base: MedidasDePantalla, actual: MedidasDePantalla): Veredicto {
  const regresiones: Cambio[] = [];
  const mejoras: Cambio[] = [];

  if (actual.desbordePagina && !base.desbordePagina)
    regresiones.push({ medida: 'desbordePagina', base: 'no', actual: 'sí' });
  if (!actual.desbordePagina && base.desbordePagina)
    mejoras.push({ medida: 'desbordePagina', base: 'sí', actual: 'no' });

  for (const medida of CONTEOS) {
    const antes = base[medida];
    const ahora = actual[medida];
    if (antes === null || ahora === null) continue;
    if (ahora > antes) regresiones.push({ medida, base: mostrar(antes), actual: mostrar(ahora) });
    if (ahora < antes) mejoras.push({ medida, base: mostrar(antes), actual: mostrar(ahora) });
  }

  if (actual.cls > base.cls + TOLERANCIA_CLS + 1e-9)
    regresiones.push({ medida: 'cls', base: mostrar(base.cls), actual: mostrar(actual.cls) });
  if (actual.cls < base.cls - TOLERANCIA_CLS - 1e-9)
    mejoras.push({ medida: 'cls', base: mostrar(base.cls), actual: mostrar(actual.cls) });

  return { regresiones, mejoras };
}

export function formatearRegresiones(ruta: string, ancho: number, veredicto: Veredicto, culpables: Culpables): string {
  return veredicto.regresiones
    .map((regresion) => {
      const texto = `${ruta} a ${ancho}px empeora ${regresion.medida}: base ${regresion.base}, actual ${regresion.actual}`;
      if (regresion.medida === 'cls') return texto;
      const lista = culpables[regresion.medida].slice(0, MAXIMO_CULPABLES);
      return lista.length ? `${texto}\n${lista.map((selector) => `  - ${selector}`).join('\n')}` : texto;
    })
    .join('\n');
}

export function formatearMejoras(ruta: string, ancho: number, veredicto: Veredicto): string {
  return veredicto.mejoras
    .map((mejora) => `${ruta} a ${ancho}px mejora ${mejora.medida}: base ${mejora.base}, actual ${mejora.actual}`)
    .join('; ');
}

export function sinCulpables(medidas: MedidasConCulpables): MedidasDePantalla {
  return {
    desbordePagina: medidas.desbordePagina,
    tablasDesbordadas: medidas.tablasDesbordadas,
    objetivosChicos: medidas.objetivosChicos,
    textoChico: medidas.textoChico,
    cls: redondearCls(medidas.cls),
  };
}

export function ordenarBase(base: LineaBase): LineaBase {
  return Object.fromEntries(Object.entries(base).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}
