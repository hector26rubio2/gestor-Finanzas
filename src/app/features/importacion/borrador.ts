import { parseCsv } from '@core/utils/csv';
export interface Campo {
  type?: string;
  enum?: string[];
  format?: string;
  items?: Campo;
  properties?: Record<string, Campo>;
  required?: string[];
  'x-ref'?: string;
}
export type Fila = Record<string, unknown>;
export type Modo = 'archivo' | 'manual' | 'pegar';
export interface Lote {
  modo: Modo;
  datos: Fila;
}
export interface Plan {
  puedeConfirmar: boolean;
  aplicadoAntes: string | null;
  truncado: boolean;
  totales: Record<string, number>;
  registros: { ref: string; etiqueta: string; estado: string; coleccion: string; permisoFaltante?: string }[];
  errores: { ruta: string; mensaje: string }[];
  grafo: {
    nodos: {
      ref: string;
      etiqueta: string;
      saldoHoy: string | null;
      saldoDespues: string | null;
      moneda: string;
      entra: string;
      sale: string;
    }[];
    enlaces: { desde: string; hacia: string; tipo: string; monto: string; moneda: string }[];
  };
  detalles: {
    ref: string;
    movimientos: {
      ref: string;
      fecha: string;
      descripcion: string;
      clase: string;
      monto: string;
      moneda: string;
      contraparte: string;
      sentido: string;
      estado?: string;
      saldoPendiente: string | null;
      interes?: string | null;
      cuotas?: number | null;
      cuotasPagadas?: number | null;
    }[];
  }[];
}
export function valor(s: string, c: Campo): unknown {
  if (c.type === 'integer') {
    if (!/^-?\d+$/.test(s) || !Number.isSafeInteger(Number(s))) throw Error('Se esperaba un entero');
    return Number(s);
  }
  if (c.type === 'boolean') {
    if (!['true', 'false'].includes(s)) throw Error('Usa true o false');
    return s === 'true';
  }
  if (c.type === 'array') {
    const a = JSON.parse(s);
    if (!Array.isArray(a)) throw Error('Lista inválida');
    return a;
  }
  return s;
}
export function leer(texto: string, tipo: string, campos: Record<string, Campo>): Fila {
  const t = texto.trim();
  if (t.startsWith('{')) return JSON.parse(t);
  const primera = t.split(/\r?\n/)[0];
  const sep = primera.includes('\t') ? '\t' : primera.includes(';') ? ';' : ',';
  if ((t.match(/"/g)?.length ?? 0) % 2) throw Error('Comillas sin cerrar');
  const [cab, ...filas] = parseCsv(texto, sep);
  const keys = cab?.map((x) => x.trim());
  if (!filas.length || new Set(keys).size !== keys.length || keys.some((k) => !Object.hasOwn(campos, k)))
    throw Error('Revisa los encabezados de la tabla y el tipo elegido.');
  return {
    schemaVersion: 1,
    [tipo]: filas.map((f, i) => {
      if (f.length !== keys.length) throw Error('Número de columnas incorrecto en fila ' + (i + 2));
      return Object.fromEntries(f.flatMap((s, j) => (s.trim() ? [[keys[j], valor(s.trim(), campos[keys[j]])]] : [])));
    }),
  };
}
export function unir(lotes: Lote[], tipos: string[]): Fila {
  const doc: Fila = { schemaVersion: 1 };
  for (const { datos } of lotes) {
    if (datos.schemaVersion !== 1) throw Error('Se requiere un documento con schemaVersion 1.');
    for (const [k, v] of Object.entries(datos)) {
      if (k === 'schemaVersion') continue;
      if (k === 'baseCurrency' && typeof v === 'string' && (!doc[k] || doc[k] === v)) {
        doc[k] = v;
        continue;
      }
      if (!tipos.includes(k) || !Array.isArray(v) || v.some((r) => !r || typeof r !== 'object' || Array.isArray(r)))
        throw Error('Colección o moneda incompatible: ' + k);
      const filas = (doc[k] ??= []) as Fila[];
      for (const r of v) {
        for (const [campo, tasa] of Object.entries(r)) {
          if (!campo.endsWith('Apr') || tasa == null) continue;
          if (!/^\d+(\.\d+)?$/.test(String(tasa)) || Number(tasa) > 1) {
            throw Error(
              `${k}, fila ${filas.length + 1}, ${campo}: usa una fracción entre 0 y 1. Para 28 % EA escribe 0.28.`,
            );
          }
        }
        filas.push(r);
      }
    }
  }
  if (!tipos.some((k) => (doc[k] as Fila[])?.length)) throw Error('Agrega al menos un registro.');
  if (new Blob([JSON.stringify(doc)]).size > 10485760) throw Error('La carga supera 10 MB.');
  return doc;
}
