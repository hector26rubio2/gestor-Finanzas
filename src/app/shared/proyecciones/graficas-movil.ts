import { marcasDeValores } from '@shared/utils';
import type { ChartOption } from '@ui/chart';

export interface AjusteMovilDeGrafica {
  readonly compactar: (valor: number) => string;
  readonly marcas?: number;
}

const MARCAS_POR_DEFECTO = 4;
const SERIES_POR_FILA_DE_LEYENDA = 3;
const ALTO_DE_FILA_DE_LEYENDA = 24;
const MARGEN_SUPERIOR = 16;

type Objeto = Record<string, unknown>;

function valorDe(dato: unknown): number {
  const bruto = typeof dato === 'object' && dato !== null ? (dato as { value?: unknown }).value : dato;
  const numero = Number(bruto);
  return Number.isFinite(numero) ? numero : 0;
}

function extremosDe(series: readonly Objeto[]): { minimo: number; maximo: number } {
  const apiladas = new Map<string, number[]>();
  let minimo = 0;
  let maximo = 0;
  for (const serie of series) {
    const datos = Array.isArray(serie['data']) ? (serie['data'] as unknown[]) : [];
    const pila = typeof serie['stack'] === 'string' ? serie['stack'] : null;
    const acumulado = pila ? (apiladas.get(pila) ?? []) : null;
    datos.forEach((dato, indice) => {
      const valor = valorDe(dato);
      const total = acumulado ? (acumulado[indice] = (acumulado[indice] ?? 0) + valor) : valor;
      maximo = Math.max(maximo, total);
      minimo = Math.min(minimo, valor);
    });
    if (pila && acumulado) apiladas.set(pila, acumulado);
    const lineas = (serie['markLine'] as { data?: { yAxis?: unknown }[] } | undefined)?.data ?? [];
    for (const linea of lineas) if (linea.yAxis !== undefined) maximo = Math.max(maximo, valorDe(linea.yAxis));
  }
  return { minimo, maximo };
}

function ejeDeValoresEnMovil(eje: Objeto, series: readonly Objeto[], ajuste: AjusteMovilDeGrafica): Objeto {
  const marcas = ajuste.marcas ?? MARCAS_POR_DEFECTO;
  const { minimo, maximo } = extremosDe(series);
  const etiqueta = (eje['axisLabel'] as Objeto | undefined) ?? {};
  return {
    ...eje,
    axisLabel: { ...etiqueta, formatter: ajuste.compactar },
    splitNumber: marcas,
    ...marcasDeValores(minimo, maximo, marcas),
  };
}

const MARCAS_DE_TIEMPO = 3;

function ejeXConPocasMarcas(eje: Objeto): Objeto {
  const etiqueta = (eje['axisLabel'] as Objeto | undefined) ?? {};
  return { ...eje, splitNumber: MARCAS_DE_TIEMPO, axisLabel: { ...etiqueta, hideOverlap: true } };
}

function ejeXEnMovil(eje: Objeto): Objeto {
  return eje['type'] === 'value' || eje['type'] === 'time' ? ejeXConPocasMarcas(eje) : eje;
}

export function adaptarGraficaAMovil(opcion: ChartOption, ajuste: AjusteMovilDeGrafica): ChartOption {
  const origen = opcion as Objeto;
  const series = (Array.isArray(origen['series']) ? origen['series'] : []) as Objeto[];
  const resultado: Objeto = { ...origen, toolbox: { show: false } };
  const leyenda = origen['legend'] as Objeto | undefined;
  if (leyenda) {
    resultado['legend'] = { ...leyenda, type: 'plain', left: 0, right: 0 };
    const nombres = series.filter((serie) => typeof serie['name'] === 'string').length;
    const filas = Math.max(1, Math.ceil(nombres / SERIES_POR_FILA_DE_LEYENDA));
    const rejilla = (origen['grid'] as Objeto | undefined) ?? {};
    resultado['grid'] = { ...rejilla, top: MARGEN_SUPERIOR + filas * ALTO_DE_FILA_DE_LEYENDA };
  }
  const eje = origen['yAxis'] as Objeto | undefined;
  if (eje && eje['type'] === 'value') resultado['yAxis'] = ejeDeValoresEnMovil(eje, series, ajuste);
  const ejeX = origen['xAxis'] as Objeto | undefined;
  if (ejeX && !Array.isArray(ejeX)) resultado['xAxis'] = ejeXEnMovil(ejeX);
  return resultado as ChartOption;
}
