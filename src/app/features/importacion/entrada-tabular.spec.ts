import { describe, expect, it } from 'vitest';
import { leer, unir, valor, type Campo } from './borrador';
import { leerTextoDeArchivo } from './entrada-tabular';

const persona: Record<string, Campo> = { ref: {}, name: {}, kind: { enum: ['Person', 'Institution'] } };
const estricto = { etiqueta: 'Personas', requeridos: ['ref', 'name', 'kind'] };
const leerPersonas = (texto: string) => leer(texto, 'people', persona, estricto).people;
const archivo = (bytes: Uint8Array<ArrayBuffer>) => ({ arrayBuffer: async () => bytes.buffer });
const LIMITE = 10 * 1024 * 1024;

describe('Entrada tabular de Carga histórica', () => {
  it.each(['\r\n', '\r', '\n'])('lee delimitador citado, saltos %j y comillas duplicadas', (salto) => {
    expect(leerPersonas('\uFEFFref;name;kind' + salto + 'p;"Ana; ""Sol""' + salto + 'Pérez";Person')).toEqual([
      { ref: 'p', name: 'Ana; "Sol"' + salto + 'Pérez', kind: 'Person' },
    ]);
  });
  it('acepta estructura Excel TSV con tabulaciones internas y comillas escapadas', () => {
    expect(leerPersonas('ref\tname\tkind\np\t"Ana\t""Sol"""\tPerson')).toEqual([
      { ref: 'p', name: 'Ana\t"Sol"', kind: 'Person' },
    ]);
  });
  it('tolera espacios alrededor de un valor citado sin borrar letras', () => {
    expect(leerPersonas(' ref ; name ; kind \np;  "Ana"  ;Person')).toEqual([
      { ref: 'p', name: 'Ana', kind: 'Person' },
    ]);
  });
  it.each(['p;"Ana"Ríos;Person', 'p;A"na";Person', 'p;"Ana;Person'])(
    'rechaza comillas mal ubicadas sin recuperar datos erróneos (%s)',
    (fila) => expect(() => leerPersonas('ref;name;kind\n' + fila)).toThrow(/comillas/i),
  );
  it('explica el formato decimal sin convertir la coma ni los separadores de miles', () => {
    const decimal = { oneOf: [{ type: 'string' }, { type: 'number' }] };
    expect(valor('1234.56', decimal)).toBe('1234.56');
    expect(() => valor('1.234,56', decimal)).toThrow(/punto decimal/);
    expect(() => valor('123,45', decimal)).toThrow(/punto decimal/);
    expect(valor('Pérez, Ana', { type: 'string' })).toBe('Pérez, Ana');
  });
});

describe('Codificación de archivos de Carga histórica', () => {
  const texto = 'ref\tname\tkind\r\np\tLucía Pérez\tPerson';
  it('lee UTF-8 con y sin BOM manteniendo acentos', async () => {
    for (const prefijo of ['', '\uFEFF']) {
      const bytes = new TextEncoder().encode(prefijo + texto);
      expect(await leerTextoDeArchivo(archivo(bytes))).toBe(texto);
    }
  });
  it.each(['little', 'big'])('lee Unicode UTF-16 con BOM %s-endian de Excel', async (endian) => {
    const bytes = new Uint8Array(texto.length * 2 + 2);
    const vista = new DataView(bytes.buffer);
    vista.setUint16(0, 0xfeff, endian === 'little');
    for (let i = 0; i < texto.length; i++) vista.setUint16(2 + i * 2, texto.charCodeAt(i), endian === 'little');
    expect(leerPersonas(await leerTextoDeArchivo(archivo(bytes)))).toEqual([
      { ref: 'p', name: 'Lucía Pérez', kind: 'Person' },
    ]);
  });
  it.each([
    [0xe9, 0x20],
    [0xff, 0xfe, 0x41],
    [0xff, 0xfe, 0x00, 0x00],
    [0x41, 0x00, 0x42, 0x00],
  ])('rechaza codificaciones no válidas sin sustituir caracteres (%j)', async (...bytes) => {
    await expect(leerTextoDeArchivo(archivo(new Uint8Array(bytes)))).rejects.toThrow(/UTF-8/);
  });
});

describe('Límites de formatos de Carga histórica', () => {
  it('acepta 10 MiB crudos de UTF-8 y rechaza un byte adicional antes de analizar', () => {
    const base = '{"schemaVersion":1,"people":[{"name":"Á"}]}';
    const maximo = base + ' '.repeat(LIMITE - new TextEncoder().encode(base).length);
    expect(leer(maximo, 'people', persona)).toEqual(JSON.parse(base));
    expect(() => leer(maximo + ' ', 'people', persona)).toThrow(/supera 10 MB/);
  });
  it('aplica el máximo al conjunto mezclado de Archivo y Pegar', () => {
    const doc = (name: string) => ({ schemaVersion: 1, people: [{ name }] });
    const resultado = (name: string) =>
      unir(
        [
          { modo: 'archivo', datos: doc('a'.repeat(5_000_000)) },
          { modo: 'pegar', datos: doc(name) },
        ],
        ['people'],
      );
    const usados = new TextEncoder().encode(JSON.stringify(resultado(''))).length;
    const final = 'b'.repeat(LIMITE - usados);
    expect(resultado(final).people).toHaveLength(2);
    expect(() => resultado(final + 'b')).toThrow(/supera 10 MB/);
  });
});
