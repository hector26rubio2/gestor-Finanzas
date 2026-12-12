import type { ChartOption } from '@ui/chart';
import { adaptarGraficaAMovil } from '@shared/proyecciones/graficas-movil';
import type { TipoVisual } from './modelo';

type Objeto = Record<string, unknown>;

const MARCAS_EN_TABLETA = 5;
const ANCHO_DE_ETIQUETA = 104;
const ANCHO_DE_ETIQUETA_DEL_SOL = 84;
const UMBRAL_DE_CELDA_OSCURA = 0.5;
const TEXTO_CLARO = '#fff';
const TEXTO_OSCURO = '#111';
const LUMINANCIA_DE_TEMA_OSCURO = 140;

function esColorClaro(color: unknown): boolean {
  const hex = typeof color === 'string' ? /^#([0-9a-f]{6})$/i.exec(color)?.[1] : undefined;
  if (!hex) return false;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > LUMINANCIA_DE_TEMA_OSCURO;
}

export interface AjusteDeVisualTableta {
  readonly compactar: (valor: number) => string;
}

function conSerie(opcion: Objeto, cambios: (serie: Objeto) => Objeto): Objeto {
  const series = Array.isArray(opcion['series']) ? (opcion['series'] as Objeto[]) : [];
  return { ...opcion, series: series.map(cambios) };
}

function etiquetaAncha(etiqueta: unknown, extra: Objeto = {}): Objeto {
  return {
    ...((etiqueta as Objeto | undefined) ?? {}),
    fontSize: 12,
    width: ANCHO_DE_ETIQUETA,
    overflow: 'truncate',
    ...extra,
  };
}

function sankeyEnTableta(serie: Objeto): Objeto {
  return {
    ...serie,
    left: 8,
    right: ANCHO_DE_ETIQUETA + 16,
    nodeWidth: 12,
    nodeGap: 10,
    label: etiquetaAncha(serie['label']),
  };
}

const ANILLOS_DEL_SOL: readonly Objeto[] = [
  { r0: '10%', r: '38%' },
  { r0: '39%', r: '62%' },
];

function solEnTableta(serie: Objeto): Objeto {
  const niveles = Array.isArray(serie['levels']) ? (serie['levels'] as Objeto[]) : [];
  return {
    ...serie,
    radius: ['10%', '62%'],
    label: etiquetaAncha(serie['label'], { minAngle: 10, width: ANCHO_DE_ETIQUETA_DEL_SOL }),
    levels: niveles.map((nivel, indice) =>
      indice === 1 || indice === 2
        ? {
            ...nivel,
            ...ANILLOS_DEL_SOL[indice - 1],
            label: etiquetaAncha(nivel['label'], { minAngle: 10, width: ANCHO_DE_ETIQUETA_DEL_SOL }),
          }
        : nivel,
    ),
  };
}

function leyendaArriba(opcion: Objeto): Objeto {
  const leyenda = (opcion['legend'] as Objeto | undefined) ?? {};
  return {
    ...opcion,
    legend: { ...leyenda, type: 'plain', orient: 'horizontal', left: 'center', right: 'auto', top: 0, bottom: 'auto' },
  };
}

function matrizEnTableta(opcion: Objeto): Objeto {
  const maximo = Number(((opcion['visualMap'] as Objeto | undefined) ?? {})['max']) || 0;
  return conSerie(opcion, (serie) => {
    if (serie['type'] !== 'heatmap') return serie;
    const etiqueta = (serie['label'] as Objeto | undefined) ?? {};
    const claro = etiqueta['color'];
    const formateador = etiqueta['formatter'] as ((p: unknown) => string) | undefined;
    return {
      ...serie,
      label: {
        ...etiqueta,
        rich: {
          oscura: { color: esColorClaro(claro) ? TEXTO_OSCURO : TEXTO_CLARO, fontSize: 12 },
          clara: { color: claro, fontSize: 12 },
        },
        formatter: (p: { value: [number, number, number] }) => {
          const texto = formateador ? formateador(p) : '';
          if (!texto) return '';
          const oscura = maximo > 0 && p.value[2] / maximo >= UMBRAL_DE_CELDA_OSCURA;
          return `{${oscura ? 'oscura' : 'clara'}|${texto}}`;
        },
      },
    };
  });
}

export function adaptarVisualATableta(
  opcion: ChartOption,
  tipo: TipoVisual,
  ajuste: AjusteDeVisualTableta,
): ChartOption {
  const base = adaptarGraficaAMovil(opcion, { compactar: ajuste.compactar, marcas: MARCAS_EN_TABLETA }) as Objeto;
  switch (tipo) {
    case 'sankey':
      return conSerie(base, sankeyEnTableta) as ChartOption;
    case 'sunburst':
      return conSerie(base, solEnTableta) as ChartOption;
    case 'pie':
      return leyendaArriba(base) as ChartOption;
    case 'matrix':
      return matrizEnTableta(base) as ChartOption;
    default:
      return base as ChartOption;
  }
}
