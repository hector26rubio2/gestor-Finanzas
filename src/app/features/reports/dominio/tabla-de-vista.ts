type Objeto = Record<string, unknown>;

export interface TablaDeVista {
  readonly columnas: readonly string[];
  readonly filas: readonly (readonly string[])[];
}

const MAXIMO_DE_FILAS = 40;

function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? valor : valor === undefined || valor === null ? [] : [valor];
}

function numeroDe(dato: unknown): number | null {
  if (typeof dato === 'number') return dato;
  if (Array.isArray(dato)) return numeroDe(dato[dato.length - 1]);
  if (dato && typeof dato === 'object') return numeroDe((dato as Objeto)['value']);
  return null;
}

function nombreDe(dato: unknown, indice: number, categorias: readonly unknown[]): string {
  if (categorias[indice] !== undefined) return String(categorias[indice]);
  if (Array.isArray(dato) && typeof dato[0] === 'string') return dato[0];
  if (dato && typeof dato === 'object' && typeof (dato as Objeto)['name'] === 'string')
    return (dato as Objeto)['name'] as string;
  return String(indice + 1);
}

export function tablaDeVista(opcion: Objeto, formato: (valor: number) => string): TablaDeVista | null {
  const series = lista(opcion['series']).filter((serie): serie is Objeto => !!serie && typeof serie === 'object');
  const conDatos = series.filter((serie) => Array.isArray(serie['data']) && (serie['data'] as unknown[]).length > 0);
  if (!conDatos.length) return null;
  const ejes = lista(opcion['xAxis']).concat(lista(opcion['yAxis'])) as Objeto[];
  const categorias = ejes.map((eje) => eje?.['data']).find((datos) => Array.isArray(datos)) as unknown[] | undefined;
  const base = conDatos[0]['data'] as unknown[];
  const largo = Math.min(base.length, MAXIMO_DE_FILAS);
  const columnas = ['', ...conDatos.map((serie, indice) => String(serie['name'] ?? indice + 1))];
  const etiquetas = categorias ?? [];
  const filas: string[][] = [];
  for (let i = 0; i < largo; i++) {
    const celdas = conDatos.map((serie) => {
      const numero = numeroDe((serie['data'] as unknown[])[i]);
      return numero === null ? '' : formato(numero);
    });
    if (celdas.every((celda) => celda === '')) continue;
    filas.push([nombreDe(base[i], i, etiquetas), ...celdas]);
  }
  if (!filas.length) return null;
  const circular = conDatos.length === 1 && (conDatos[0]['type'] === 'pie' || conDatos[0]['type'] === 'sunburst');
  return { columnas: circular ? ['', columnas[1]] : columnas, filas };
}
