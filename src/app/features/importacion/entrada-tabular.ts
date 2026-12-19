/** Lee una tabla del importador sin corregir silenciosamente comillas mal ubicadas. */
export function leerTablaSeparada(texto: string, separador: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '');
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let estado: 'normal' | 'citado' | 'cerrado' = 'normal';
  let numeroDeLinea = 1;

  const cerrarCampo = () => {
    fila.push(campo);
    campo = '';
    estado = 'normal';
  };
  const cerrarFila = () => {
    cerrarCampo();
    if (fila.length > 1 || fila[0].trim() !== '') filas.push(fila);
    fila = [];
  };

  for (let i = 0; i < limpio.length; i++) {
    const actual = limpio[i];
    if (estado === 'citado') {
      if (actual === '"') {
        if (limpio[i + 1] === '"') {
          campo += '"';
          i++;
        } else estado = 'cerrado';
      } else {
        campo += actual;
        if (actual === '\n' || (actual === '\r' && limpio[i + 1] !== '\n')) numeroDeLinea++;
      }
      continue;
    }
    if (actual === separador) {
      cerrarCampo();
      continue;
    }
    if (actual === '\r' || actual === '\n') {
      cerrarFila();
      if (actual === '\r' && limpio[i + 1] === '\n') i++;
      numeroDeLinea++;
      continue;
    }
    if (estado === 'cerrado') {
      if (actual === ' ' || actual === '\t') continue;
      throw Error(
        'Línea ' + numeroDeLinea + ': después de cerrar las comillas debe ir un separador o el fin de la fila.',
      );
    }
    if (actual === '"') {
      if (campo.trim() !== '') {
        throw Error('Línea ' + numeroDeLinea + ': las comillas deben abrir el campo; duplica las comillas internas.');
      }
      estado = 'citado';
      campo = '';
      continue;
    }
    campo += actual;
  }

  if (estado === 'citado') throw Error('Comillas sin cerrar al final de la tabla.');
  if (estado === 'cerrado' || campo !== '' || fila.length > 0) cerrarFila();
  return filas;
}

/** Excel puede exportar TSV como Unicode (UTF-16). Solo lo detectamos con BOM inequívoco. */
export async function leerTextoDeArchivo(archivo: Pick<Blob, 'arrayBuffer'>): Promise<string> {
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const [primero, segundo, tercero, cuarto] = bytes;
  const utf32 =
    (primero === 0xff && segundo === 0xfe && tercero === 0 && cuarto === 0) ||
    (primero === 0 && segundo === 0 && tercero === 0xfe && cuarto === 0xff);
  const codificacion =
    primero === 0xff && segundo === 0xfe ? 'utf-16le' : primero === 0xfe && segundo === 0xff ? 'utf-16be' : 'utf-8';
  try {
    if (utf32) throw Error();
    const texto = new TextDecoder(codificacion, { fatal: true }).decode(bytes);
    if (texto.includes('\0')) throw Error();
    return texto;
  } catch {
    throw Error('Codificación no válida. Guarda el archivo como UTF-8 o como Unicode UTF-16 con BOM.');
  }
}
