import type { ChartOption, TablaDeValores } from '@ui/chart';
import { adaptarGraficaAMovil } from '@shared/proyecciones/graficas-movil';
import type { TipoVisual } from './modelo';

export type VistaInicialMovil = 'grafica' | 'tabla';

const TIPOS_QUE_EMPIEZAN_EN_TABLA: ReadonlySet<TipoVisual> = new Set(['sankey', 'chord', 'calendar', 'matrix']);

export function vistaInicialEnMovil(tipo: TipoVisual, hayTabla: boolean): VistaInicialMovil {
  return hayTabla && TIPOS_QUE_EMPIEZAN_EN_TABLA.has(tipo) ? 'tabla' : 'grafica';
}

type Objeto = Record<string, unknown>;

const ANCHO_DE_ETIQUETA_EN_MOVIL = 64;

function conSerie(opcion: Objeto, cambios: (serie: Objeto) => Objeto): Objeto {
  const series = Array.isArray(opcion['series']) ? (opcion['series'] as Objeto[]) : [];
  return { ...opcion, series: series.map(cambios) };
}

function etiquetaCorta(etiqueta: unknown, extra: Objeto = {}): Objeto {
  return {
    ...((etiqueta as Objeto | undefined) ?? {}),
    fontSize: 12,
    width: ANCHO_DE_ETIQUETA_EN_MOVIL,
    overflow: 'truncate',
    ...extra,
  };
}

function sankeyEnMovil(serie: Objeto): Objeto {
  const vertical = serie['orient'] === 'vertical';
  return {
    ...serie,
    left: 4,
    right: vertical ? 4 : ANCHO_DE_ETIQUETA_EN_MOVIL + 12,
    nodeWidth: 10,
    nodeGap: 8,
    label: etiquetaCorta(serie['label']),
  };
}

function solEnMovil(serie: Objeto): Objeto {
  const niveles = Array.isArray(serie['levels']) ? (serie['levels'] as Objeto[]) : [];
  return {
    ...serie,
    radius: ['10%', '96%'],
    label: etiquetaCorta(serie['label'], { minAngle: 14 }),
    levels: niveles.map((nivel, indice) =>
      indice === 2
        ? { ...nivel, label: etiquetaCorta(nivel['label'], { position: 'inside', rotate: 'radial', color: '#fff' }) }
        : nivel,
    ),
  };
}

function tortaEnMovil(opcion: Objeto): Objeto {
  const leyenda = (opcion['legend'] as Objeto | undefined) ?? {};
  const resultado = conSerie(opcion, (serie) =>
    serie['type'] === 'pie'
      ? {
          ...serie,
          center: ['50%', '44%'],
          label: { ...(serie['label'] as Objeto), fontSize: 12, overflow: 'truncate' },
        }
      : serie,
  );
  return {
    ...resultado,
    media: undefined,
    legend: {
      ...leyenda,
      type: 'plain',
      orient: 'horizontal',
      left: 'center',
      right: 'auto',
      top: 'auto',
      bottom: 0,
      width: '94%',
      height: 'auto',
    },
  };
}

function calendarioEnMovil(opcion: Objeto): Objeto {
  const calendario = (opcion['calendar'] as Objeto | undefined) ?? {};
  const mapa = (opcion['visualMap'] as Objeto | undefined) ?? {};
  return {
    ...opcion,
    calendar: { ...calendario, left: 24, right: 6, dayLabel: { ...(calendario['dayLabel'] as Objeto), fontSize: 12 } },
    visualMap: { ...mapa, itemHeight: 110, itemWidth: 12 },
  };
}

export interface AjusteDeVisualMovil {
  readonly compactar: (valor: number) => string;
  readonly formato: (valor: number) => string;
  readonly locale: string;
  readonly concepto: string;
}

const FILAS_DE_TABLA_EN_MOVIL = 30;

function tablaDe(ajuste: AjusteDeVisualMovil, filas: { nombre: string; valor: number }[]): TablaDeValores {
  return {
    concepto: ajuste.concepto,
    filas: filas.sort((a, b) => b.valor - a.valor).slice(0, FILAS_DE_TABLA_EN_MOVIL),
    formato: ajuste.formato,
    locale: ajuste.locale,
  };
}

function datosDe(opcion: Objeto): unknown[][] {
  const series = Array.isArray(opcion['series']) ? (opcion['series'] as Objeto[]) : [];
  return (Array.isArray(series[0]?.['data']) ? series[0]['data'] : []) as unknown[][];
}

function nombresDeEje(opcion: Objeto, eje: 'xAxis' | 'yAxis'): string[] {
  const datos = (opcion[eje] as { data?: unknown } | undefined)?.data;
  return Array.isArray(datos) ? datos.map(String) : [];
}

function tablaDeCalendario(opcion: Objeto, ajuste: AjusteDeVisualMovil): TablaDeValores {
  return tablaDe(
    ajuste,
    datosDe(opcion).map((dia) => ({ nombre: String(dia[0]), valor: Number(dia[1]) })),
  );
}

function tablaDeMatriz(opcion: Objeto, ajuste: AjusteDeVisualMovil): TablaDeValores {
  const columnas = nombresDeEje(opcion, 'xAxis');
  const filas = nombresDeEje(opcion, 'yAxis');
  return tablaDe(
    ajuste,
    datosDe(opcion)
      .filter((celda) => Number(celda[2]) > 0)
      .map((celda) => ({
        nombre: `${columnas[Number(celda[0])]} · ${filas[Number(celda[1])]}`,
        valor: Number(celda[2]),
      })),
  );
}

export function adaptarVisualAMovil(opcion: ChartOption, tipo: TipoVisual, ajuste: AjusteDeVisualMovil): ChartOption {
  const base = adaptarGraficaAMovil(opcion, { compactar: ajuste.compactar }) as Objeto;
  switch (tipo) {
    case 'sankey':
      return conSerie(base, sankeyEnMovil) as ChartOption;
    case 'sunburst':
      return conSerie(base, solEnMovil) as ChartOption;
    case 'pie':
      return tortaEnMovil(base) as ChartOption;
    case 'calendar':
      return { ...calendarioEnMovil(base), tablaAlternativa: tablaDeCalendario(base, ajuste) } as ChartOption;
    case 'matrix':
      return { ...base, tablaAlternativa: tablaDeMatriz(base, ajuste) } as ChartOption;
    default:
      return base as ChartOption;
  }
}
