/** CSV text originated in descriptions or names must never be a spreadsheet formula. */
export function textoSeguroParaCsv(valor: string): string {
  return /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
}

export function escapeCsv(value: unknown, separator = ';'): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (!text.includes(separator) && !text.includes('"') && !/[\r\n]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[], separator = ';'): string {
  const cabecera = columns.map((column) => escapeCsv(column.header, separator)).join(separator);
  const cuerpo = rows.map((row) => columns.map((column) => escapeCsv(column.value(row), separator)).join(separator));
  return [cabecera, ...cuerpo].join('\r\n');
}

export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function parseCsv(text: string, separator = ';'): string[][] {
  const limpio = text.replace(/^\uFEFF/, '');
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let entreComillas = false;
  const cerrarCampo = () => {
    fila.push(campo);
    campo = '';
  };
  const cerrarFila = () => {
    cerrarCampo();
    if (fila.length > 1 || fila[0].trim() !== '') filas.push(fila);
    fila = [];
  };
  for (let i = 0; i < limpio.length; i++) {
    const letra = limpio[i];
    if (entreComillas) {
      if (letra === '"') {
        if (limpio[i + 1] === '"') {
          campo += '"';
          i++;
        } else entreComillas = false;
      } else campo += letra;
      continue;
    }
    if (letra === '"' && campo === '') {
      entreComillas = true;
      continue;
    }
    if (letra === separator) {
      cerrarCampo();
      continue;
    }
    if (letra === '\r') continue;
    if (letra === '\n') {
      cerrarFila();
      continue;
    }
    campo += letra;
  }
  if (campo !== '' || fila.length) cerrarFila();
  return filas;
}
