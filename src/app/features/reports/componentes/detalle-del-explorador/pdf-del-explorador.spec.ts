import type { Movement } from '@core/state';
import { describe, expect, it } from 'vitest';
import {
  cifrasDelPdf,
  crearPdfCompuestoDelExplorador,
  crearPdfDelExplorador,
  type InformePdfDelExplorador,
} from './pdf-del-explorador';

const construirInforme = (movimientos: readonly Movement[]): InformePdfDelExplorador => ({
  titulo: 'Informe del Explorador',
  alcance: 'Solo detalle filtrado',
  periodo: { etiqueta: 'Periodo', inicio: '2026-10-01', fin: '2026-12-31' },
  filtros: [
    ['Cuenta', 'Ahorros de prueba'],
    ['Categoría', 'Mercado de prueba'],
  ],
  movimientos,
  cuenta: () => 'Ahorros de prueba',
  dinero: (valor) => 'COP ' + valor,
  textos: {
    cantidad: String(movimientos.length) + ' movimientos',
    fecha: 'Fecha',
    descripcion: 'Descripción',
    cuenta: 'Cuenta',
    categoria: 'Categoría',
    importe: 'Importe',
    ingresos: 'Ingresos',
    gastos: 'Gastos',
    mensual: 'Ingresos y gastos por mes',
    principalesCategorias: 'Gastos principales por categoría',
    sinDatos: 'Sin datos para esta gráfica',
    sinCategoria: 'Sin categoría',
  },
});

function leer(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(lector.error);
    lector.readAsText(blob, 'ISO-8859-1');
  });
}

const gasto = (n: number): Movement => ({
  id: String(n),
  date: '2026-12-03',
  kind: 'expense',
  amount: -16000 - n,
  category: 'Mercado de prueba',
  status: 'confirmed',
  description: 'Fila de prueba ' + n + ' con acentos: acción y café',
  accountId: 'a',
});

describe('PDF vectorial del Explorador', () => {
  it('crea un PDF auténtico en el cliente', async () => {
    const blob = crearPdfDelExplorador(construirInforme([gasto(1)]));
    expect(blob.type).toBe('application/pdf');
    const datos = await leer(blob);
    expect(datos.startsWith('%PDF-')).toBe(true);
    expect(datos).toContain('/Title (Informe del Explorador)');
    expect(datos.trimEnd().endsWith('%%EOF')).toBe(true);
  });

  it('pagina una tabla larga con descripciones envueltas sin recortar a una página de UI', async () => {
    const datos = await leer(crearPdfDelExplorador(construirInforme(Array.from({ length: 135 }, (_, n) => gasto(n)))));
    expect([...datos.matchAll(/\/Type \/Page\b/g)].length).toBeGreaterThanOrEqual(3);
  });
});

async function leerTexto(blob: Blob): Promise<string> {
  const bytes = await new Promise<Uint8Array>((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(new Uint8Array(lector.result as ArrayBuffer));
    lector.onerror = () => reject(lector.error);
    lector.readAsArrayBuffer(blob);
  });
  const bruto = new TextDecoder('latin1').decode(bytes);
  const streams = [...bruto.matchAll(/<<\s*\/Length (\d+)\s+\/Filter \/FlateDecode\s*>>\s*stream\r?\n/g)];
  const textos = await Promise.all(
    streams.map(async (m) => {
      const inicio = m.index + m[0].length;
      const comprimido = new ReadableStream({
        start(control) {
          control.enqueue(bytes.slice(inicio, inicio + Number(m[1])));
          control.close();
        },
      });
      const plano = await new Response(comprimido.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
      return new TextDecoder('latin1').decode(plano);
    }),
  );
  return textos.join('\n');
}

describe('PDF compuesto del Explorador', () => {
  const grafica = {
    titulo: 'Gráfica sintética',
    png: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    ancho: 1,
    alto: 1,
  };

  it('incorpora gráficas PNG en formato A4', async () => {
    const pdf = crearPdfCompuestoDelExplorador(construirInforme([gasto(1)]), {
      graficas: [grafica, { ...grafica, titulo: 'Segunda gráfica ficticia' }],
      incluirTabla: false,
    });
    const partes = await leer(pdf);
    expect(pdf.type).toBe('application/pdf');
    expect(partes).toContain('/Subtype /Image');
    const caja = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)/.exec(partes);
    expect(Number(caja?.[1])).toBeCloseTo(595.28);
    expect(Number(caja?.[2])).toBeCloseTo(841.89);
    expect(await leerTexto(pdf)).toContain('Segunda');
  });

  it('comparte una página si las dos gráficas PNG son compactas y conserva su transparencia', async () => {
    const compacta = {
      ...grafica,
      ancho: 60,
      alto: 12,
      png: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADwAAAAMCAYAAAA+ht7fAAAAOklEQVR4nGNgGAWjYFgBRhiDvbR5H8MwBz+7a52YGEYYYGIYYYCJYYQBJoYRBpgG2gGjYBSMAgZKAAAEdQQMkjdJ4wAAAABJRU5ErkJggg==',
    };
    const blob = crearPdfCompuestoDelExplorador(construirInforme([gasto(1)]), {
      graficas: [
        { ...compacta, titulo: 'Primera compacta' },
        { ...compacta, titulo: 'Segunda compacta' },
      ],
      incluirTabla: false,
    });
    const bruto = await leer(blob);
    expect([...bruto.matchAll(/\/Type \/Page\b/g)]).toHaveLength(1);
    expect(bruto).toContain('/SMask');
    const texto = await leerTexto(blob);
    expect(texto).toContain('Primera compacta');
    expect(texto).toContain('Segunda compacta');
  });

  it('muestra alcance, dos periodos y notas al lado de la gráfica', async () => {
    const informe = construirInforme([gasto(1)]);
    const pdf = crearPdfCompuestoDelExplorador(informe, {
      graficas: [{ ...grafica, periodo: 'Anterior 2026-07-01 - 2026-09-30', hallazgo: 'Hallazgo comprobado' }],
      incluirTabla: false,
      cifras: { ingresos: 42000, gastos: 16001, neto: 25999 },
      anterior: { inicio: '2026-07-01', fin: '2026-09-30', cifras: { ingresos: 40000, gastos: 15000, neto: 25000 } },
    });
    const datos = await leerTexto(pdf);
    expect(datos).toContain('Resumen ejecutivo');
    expect(datos).toContain('2026-10-01 - 2026-12-31');
    expect(datos).toContain('2026-07-01 - 2026-09-30');
    expect(datos).toContain('COP 25999');
    expect(datos).toContain('+COP 999');
    expect(datos).toContain('Hallazgo comprobado');
    expect(datos).not.toContain('Fila de prueba 1');
  });

  it('omite totales y comparación si el contexto autorizado no los proporciona', async () => {
    const datos = await leerTexto(
      crearPdfCompuestoDelExplorador(construirInforme([]), {
        graficas: [grafica],
        incluirTabla: false,
      }),
    );
    expect(datos).not.toContain('Comparaci');
    expect(datos).not.toContain('COP 0');
  });

  it('concilia cifras económicas de confirmados sin contar principal ni pendientes', () => {
    expect(
      cifrasDelPdf([
        gasto(1),
        { ...gasto(2), kind: 'income', amount: 42000 },
        { ...gasto(3), effect: 'neutral', amount: -99000 },
        { ...gasto(4), status: 'pending' },
      ]),
    ).toEqual({ ingresos: 42000, gastos: 16001, neto: 25999 });
  });

  it('agrega las 135 filas si se elige la tabla y permite exportar solo tabla', async () => {
    const informe = construirInforme(Array.from({ length: 135 }, (_, n) => gasto(n)));
    const graficas = [grafica];
    const sinTabla = crearPdfCompuestoDelExplorador(informe, { graficas, incluirTabla: false });
    const conTabla = crearPdfCompuestoDelExplorador(informe, { graficas, incluirTabla: true });
    const tablaSola = await leer(crearPdfCompuestoDelExplorador(informe, { graficas: [], incluirTabla: true }));
    expect(conTabla.size).toBeGreaterThan(sinTabla.size);
    const texto = await leerTexto(conTabla);
    expect(texto).toContain('Fila de prueba 0');
    expect(texto).toContain('Fila de prueba 134');
    expect([...texto.matchAll(/\(Fecha\)/g)].length).toBeGreaterThan(1);
    expect(tablaSola).not.toContain('/Subtype /Image');
    expect([...tablaSola.matchAll(/\/Type \/Page\b/g)].length).toBeGreaterThanOrEqual(3);
  });

  it('rechaza composiciones vacías, gráficos remotos y dimensiones falsas', () => {
    const informe = construirInforme([gasto(1)]);
    expect(() => crearPdfCompuestoDelExplorador(informe, { graficas: [], incluirTabla: false })).toThrow(RangeError);
    expect(() =>
      crearPdfCompuestoDelExplorador(informe, {
        graficas: [{ ...grafica, png: 'https://example.invalid/grafica.png' }],
        incluirTabla: false,
      }),
    ).toThrow(TypeError);
    expect(() =>
      crearPdfCompuestoDelExplorador(informe, { graficas: [{ ...grafica, alto: 99 }], incluirTabla: false }),
    ).toThrow(TypeError);
  });
});
