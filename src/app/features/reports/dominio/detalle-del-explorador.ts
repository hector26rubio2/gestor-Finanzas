import type { Movement } from '@core/state';
import { agregar, etiquetaDeDimension, valorDeMedida } from '@shared/graficas/datos';
import { dimension2De, dimensionDe, limiteDe, medidaDe, type Pedido } from '@shared/graficas/entorno';
import type { Dimension, Measure } from '@shared/graficas/modelo';
import type { ChartOption } from '@ui/chart';

export interface PuntoDelExplorador {
  readonly etiqueta: string;
  readonly valor: number;
  readonly medida: Measure;
  readonly movimientos: readonly Movement[];
}

type Objeto = Record<string, unknown>;
const objeto = (valor: unknown): Objeto => (valor && typeof valor === 'object' ? (valor as Objeto) : {});
const lista = (valor: unknown): unknown[] => (Array.isArray(valor) ? valor : valor ? [valor] : []);
const simple = new Set(['bar', 'barH', 'line', 'area', 'pie']);
const cruzado = new Set(['grouped', 'stackedBars', 'stackedArea', 'multiLine']);
const claveIgual = (valores: readonly string[], etiqueta: string): boolean =>
  valores.length === 1 && valores[0] === etiqueta;

export function vincularPuntosDeLaGrafica(pedido: Pedido, opcion: ChartOption) {
  const { config, movs, entorno } = pedido;
  const puntos = new Map<string, PuntoDelExplorador>();
  const medida = medidaDe(config);
  const axis =
    config.tipo === 'barH' || (cruzado.has(config.tipo) && config.variant === 'horizontal') ? 'yAxis' : 'xAxis';
  const etiquetas = lista(objeto(lista(objeto(opcion)[axis])[0])['data']);
  const dimension = dimensionDe(config, config.tipo === 'line' || config.tipo === 'area' ? 'date' : 'category');
  const dimension2 = cruzado.has(config.tipo) ? dimension2De(config) : null;
  const agrupar = (dim: Dimension) => {
    const grupos = new Map<string, Map<string, Movement[]>>();
    for (const mov of movs) {
      const { label, key } = etiquetaDeDimension(mov, dim, entorno.ctx);
      const claves = grupos.get(label) ?? new Map<string, Movement[]>();
      const filas = claves.get(key) ?? [];
      filas.push(mov);
      claves.set(key, filas);
      grupos.set(label, claves);
    }
    return grupos;
  };
  const grupos = agrupar(dimension);
  const segundos = dimension2 ? agrupar(dimension2) : null;
  const restoDeTorta =
    config.tipo === 'pie'
      ? new Set(
          agregar(movs, dimension, medida, entorno.ctx)
            .filter((v) => v.value > 0)
            .slice(limiteDe(config, 8))
            .map((v) => v.key),
        )
      : null;
  const dias = new Map<string, Movement[]>();
  if (config.tipo === 'calendar') {
    for (const m of movs) {
      const dia = dias.get(m.date) ?? [];
      dia.push(m);
      dias.set(m.date, dia);
    }
  }

  if (!simple.has(config.tipo) && !dimension2 && config.tipo !== 'calendar') return { opcion, puntos };
  const series = lista(objeto(opcion)['series']).map((s, si) => {
    const serie = objeto(s);
    if (!Array.isArray(serie['data'])) return s;
    const data = serie['data'].map((dato: unknown, di: number) => {
      const d = objeto(dato);
      const valor = Array.isArray(dato) ? dato[1] : typeof dato === 'number' ? dato : d['value'];
      const etiqueta =
        config.tipo === 'calendar' && Array.isArray(dato)
          ? dato[0]
          : typeof d['name'] === 'string'
            ? d['name']
            : etiquetas[di];
      if (typeof etiqueta !== 'string' || typeof valor !== 'number' || !Number.isFinite(valor)) return dato;
      let filas: Movement[] = [];
      if (config.tipo === 'calendar') {
        filas = dias.get(etiqueta) ?? [];
      } else if (restoDeTorta && d['id'] === '') {
        filas = movs.filter((m) => restoDeTorta.has(etiquetaDeDimension(m, dimension, entorno.ctx).key));
      } else {
        const porClave = grupos.get(etiqueta);
        if (porClave && porClave.size !== 1) return dato;
        filas = porClave?.values().next().value ?? [];
      }
      const nombreSerie = serie['name'];
      if (dimension2 && typeof nombreSerie === 'string') {
        const claves = [...(segundos?.get(nombreSerie)?.keys() ?? [])];
        if (claves.length !== 1) return dato;
        filas = filas.filter((m) => claveIgual(claves, etiquetaDeDimension(m, dimension2, entorno.ctx).key));
      } else if (dimension2) return dato;

      if (medida === 'expense' || medida === 'income') {
        filas = filas.filter((m) => valorDeMedida([m], medida) !== 0);
      }
      if (!filas.length || Math.abs(valorDeMedida(filas, medida) - valor) > 0.0001) return dato;
      const id = `detalle:${si}:${di}`;
      puntos.set(id, {
        etiqueta: dimension2 ? `${etiqueta} · ${nombreSerie}` : etiqueta,
        medida,
        valor,
        movimientos: filas,
      });
      return { ...d, id, value: Array.isArray(dato) ? dato : valor };
    });
    return { ...serie, data };
  });
  return { opcion: puntos.size ? ({ ...opcion, series } as ChartOption) : opcion, puntos };
}

/** CSV text originated in descriptions or names must never be a spreadsheet formula. */
export function textoSeguroParaCsv(valor: string): string {
  return /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
}

export function filtrarTextoDelExplorador(
  movimientos: readonly Movement[],
  texto: string,
  nombreCuenta: (movimiento: Movement) => string,
): readonly Movement[] {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const palabras = normalizar(texto).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return movimientos;
  return movimientos.filter((m) => {
    const campos = normalizar([m.description, m.category, nombreCuenta(m)].join(' '));
    return palabras.every((palabra) => campos.includes(palabra));
  });
}
