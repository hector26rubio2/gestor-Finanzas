import { parseCsv } from '@core/utils';

export interface FilaDelExtracto {
  readonly id: string;
  readonly fecha: string;
  readonly descripcion: string;
  readonly importe: number;
  readonly duplicada: boolean;
}

export interface ExtractoParseado {
  readonly filas: readonly FilaDelExtracto[];
  readonly omitidas: number;
  readonly filasTexto: readonly string[][];
  readonly encabezadoReconocido: boolean;
}

interface Columnas {
  fecha: number;
  descripcion: number;
  importe: number;
  debito: number;
  credito: number;
}

export function normalizar(texto: string): string {
  return texto
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function separadorDe(texto: string): string {
  const primera = texto.split(/\r?\n/).find((linea) => linea.trim() !== '') ?? '';
  const [puntoYComa, comas] = [primera.split(';').length - 1, primera.split(',').length - 1];
  return puntoYComa >= comas ? ';' : ',';
}

export function parseImporte(valor: string): number | null {
  const limpio = valor.replace(/[^\d.,\-+]/g, '').trim();
  if (!limpio) return null;
  const negativo = limpio.startsWith('-');
  const magnitud = limpio.replace(/[-+]/g, '');
  const ultimoPunto = magnitud.lastIndexOf('.');
  const ultimaComa = magnitud.lastIndexOf(',');
  let sinMiles: string;
  if (ultimoPunto >= 0 && ultimaComa >= 0) {
    const decimal = ultimoPunto > ultimaComa ? '.' : ',';
    sinMiles = magnitud
      .split(decimal === '.' ? ',' : '.')
      .join('')
      .replace(decimal === '.' ? '.' : ',', '.');
  } else if (ultimaComa >= 0) {
    const partes = magnitud.split(',');
    sinMiles =
      partes.length > 1 && partes.at(-1)!.length === 3 && partes.length === 2 ? partes.join('') : partes.join('.');
  } else {
    const partes = magnitud.split('.');
    sinMiles =
      partes.length > 2 || (partes.length === 2 && partes[1].length === 3 && partes[0].length <= 3)
        ? partes.join('')
        : magnitud;
  }
  const numero = Number(sinMiles);
  return Number.isFinite(numero) ? (negativo ? -numero : numero) : null;
}

export function parseFecha(valor: string): string | null {
  const limpio = valor
    .trim()
    .replace(/-/g, '/')
    .replace(/\.\d+$/, '');
  const iso = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(limpio);
  if (iso) return isoDe(+iso[1], +iso[2], +iso[3]);
  const corta = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(limpio);
  if (!corta) return null;
  const [a, b, c] = [+corta[1], +corta[2], +corta[3]];
  const anio = c < 100 ? 2000 + c : c;
  if (a > 12) return isoDe(anio, b, a);
  if (b > 12) return isoDe(anio, a, b);
  return isoDe(anio, b, a);
}

function isoDe(anio: number, mes: number, dia: number): string | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDelMes(anio, mes)) return null;
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

const diasDelMes = (anio: number, mes: number): number => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

export function interpretarExtracto(texto: string, existentes: ReadonlySet<string> = new Set()): ExtractoParseado {
  const separador = separadorDe(texto);
  const filasTextuales = parseCsv(texto, separador);
  if (!filasTextuales.length) return { filas: [], omitidas: 0, filasTexto: [], encabezadoReconocido: false };
  const [encabezado, ...cuerpo] = filasTextuales;
  const normalizadas = encabezado.map(normalizar);
  const buscar = (...nombres: readonly string[]): number => {
    for (const nombre of nombres) {
      const indice = normalizadas.indexOf(nombre);
      if (indice >= 0) return indice;
    }
    return normalizadas.findIndex((celda) => celda && nombres.some((nombre) => celda.includes(nombre)));
  };
  const columnas: Columnas = {
    fecha: buscar('fecha', 'date', 'dia'),
    descripcion: buscar('descripcion', 'description', 'concepto', 'detalle'),
    importe: buscar('importe', 'monto', 'valor', 'amount'),
    debito: buscar('debito', 'debit'),
    credito: buscar('credito', 'credit'),
  };
  if (columnas.fecha < 0 || (columnas.importe < 0 && columnas.debito < 0 && columnas.credito < 0))
    return { filas: [], omitidas: cuerpo.length, filasTexto: cuerpo, encabezadoReconocido: false };

  const filas: FilaDelExtracto[] = [];
  let omitidas = 0;
  cuerpo.forEach((cuerpoFila, indice) => {
    const textoDe = (columna: number) => (columna >= 0 ? (cuerpoFila[columna] ?? '').trim() : '');
    const fecha = parseFecha(textoDe(columnas.fecha));
    const importeImplicito = parseImporte(textoDe(columnas.importe));
    const debito = parseImporte(textoDe(columnas.debito)) ?? 0;
    const credito = parseImporte(textoDe(columnas.credito)) ?? 0;
    const importe =
      importeImplicito !== null
        ? importeImplicito
        : columnas.importe < 0 && (debito !== 0 || credito !== 0)
          ? credito - debito
          : null;
    const descripcion = textoDe(columnas.descripcion);
    if (!fecha || importe === null || importe === 0) {
      omitidas++;
      return;
    }
    const clave = `${fecha}|${importe}|${normalizar(descripcion)}`;
    filas.push({
      id: `extracto-${indice}`,
      fecha,
      descripcion,
      importe,
      duplicada: existentes.has(clave),
    });
  });
  return { filas, omitidas, filasTexto: cuerpo, encabezadoReconocido: true };
}
