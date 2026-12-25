import { leerTablaSeparada } from './entrada-tabular';
export interface Campo {
  type?: string;
  enum?: string[];
  format?: string;
  items?: Campo;
  properties?: Record<string, Campo>;
  oneOf?: Campo[];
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
  errores: { ruta: string; code?: string; mensaje: string }[];
  grafo: {
    nodos: {
      ref: string;
      etiqueta: string;
      tipo?: string;
      saldoHoy: string | null;
      saldoDespues: string | null;
      moneda: string;
      entra: string;
      sale: string;
    }[];
    enlaces: { desde: string; hacia: string; tipo: string; monto: string; moneda: string; movimientos?: number }[];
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
  if (
    c.oneOf?.some((opcion) => opcion.type === 'number') &&
    c.oneOf.some((opcion) => opcion.type === 'string') &&
    s.includes(',')
  ) {
    throw Error('Usa punto decimal y no incluyas separadores de miles: escribe 1234.56.');
  }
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
/** JSON.parse valida sintaxis pero conserva silenciosamente la última llave repetida.
 * Verificamos cada objeto del texto original antes de agregarlo al borrador. */
function leerJsonSinDuplicados(texto: string): Fila {
  const doc = JSON.parse(texto) as Fila;
  let i = 0;
  const espacio = () => {
    while (i < texto.length && /\s/.test(texto[i])) i++;
  };
  const cadena = (): string => {
    const inicio = i++;
    while (i < texto.length) {
      const token = texto[i++];
      if (token === '\\') i++;
      else if (token === '"') break;
    }
    return texto.slice(inicio, i);
  };
  function recorrer(profundidad: number) {
    if (profundidad > 64) throw Error('El lote JSON supera el nivel máximo de anidación.');
    espacio();
    const token = texto[i];
    if (token === '{') {
      i++;
      espacio();
      const claves = new Set<string>();
      while (texto[i] !== '}') {
        espacio();
        const clave = JSON.parse(cadena()) as string;
        if (claves.has(clave))
          throw Error('El JSON repite la propiedad "' + clave + '". Corrige el lote para no reemplazar valores.');
        claves.add(clave);
        espacio();
        i++;
        recorrer(profundidad + 1);
        espacio();
        if (texto[i] === ',') i++;
      }
      i++;
    } else if (token === '[') {
      i++;
      espacio();
      while (texto[i] !== ']') {
        recorrer(profundidad + 1);
        espacio();
        if (texto[i] === ',') i++;
      }
      i++;
    } else if (token === '"') {
      cadena();
    } else {
      while (i < texto.length && !/[\s,}\]]/.test(texto[i])) i++;
    }
  }
  recorrer(1);
  return doc;
}
export function leer(
  texto: string,
  tipo: string,
  campos: Record<string, Campo>,
  tablaEstricta?: { etiqueta: string; requeridos: readonly string[] },
): Fila {
  const t = texto.trim();
  if (new Blob([texto]).size > 10485760) throw Error('La carga supera 10 MB.');
  if (t.startsWith('{')) {
    const documento = leerJsonSinDuplicados(t);
    if (documento.format === 'finanzas-export') {
      throw Error(
        'Este archivo es una copia personal, no un lote importable. En Preferencias → Privacidad elige Exportar para Carga histórica.',
      );
    }
    return documento;
  }
  const primera = t.split(/\r\n|\n|\r/)[0];
  const sep = primera.includes('\t') ? '\t' : primera.includes(';') ? ';' : ',';
  const [cab, ...filas] = leerTablaSeparada(texto, sep);
  const keys = cab?.map((x) => x.trim());
  if (!filas.length || new Set(keys).size !== keys.length || keys.some((k) => !Object.hasOwn(campos, k)))
    throw Error('Revisa los encabezados de la tabla y el tipo elegido.');
  if (tablaEstricta) {
    const faltan = tablaEstricta.requeridos.filter((k) => !keys.includes(k));
    if (faltan.length)
      throw Error(
        'La tabla de ' + tablaEstricta.etiqueta + ' no tiene las columnas obligatorias: ' + faltan.join(', ') + '.',
      );
  }
  return {
    schemaVersion: 1,
    [tipo]: filas.map((f, i) => {
      if (f.length !== keys.length) throw Error('Número de columnas incorrecto en fila ' + (i + 2));
      if (tablaEstricta) {
        const faltan = tablaEstricta.requeridos.filter((k) => !f[keys.indexOf(k)]?.trim());
        if (faltan.length)
          throw Error('Fila ' + (i + 2) + ' de ' + tablaEstricta.etiqueta + ': completa ' + faltan.join(', ') + '.');
        for (const [j, celda] of f.entries()) {
          const contenido = celda.trim(),
            k = keys[j],
            campo = campos[k];
          if (!contenido) continue;
          if (campo.enum && !campo.enum.some((v) => String(v) === contenido))
            throw Error(
              'Fila ' +
                (i + 2) +
                ' de ' +
                tablaEstricta.etiqueta +
                ': el valor de ' +
                k +
                ' no corresponde al tipo elegido.',
            );
          if (campo.format === 'date') {
            const fecha = new Date(contenido + 'T00:00:00Z');
            if (
              !/^\d{4}-\d{2}-\d{2}$/.test(contenido) ||
              !Number.isFinite(fecha.getTime()) ||
              fecha.toISOString().slice(0, 10) !== contenido
            )
              throw Error('Fila ' + (i + 2) + ': usa una fecha válida AAAA-MM-DD en ' + k + '.');
          }
        }
      }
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
