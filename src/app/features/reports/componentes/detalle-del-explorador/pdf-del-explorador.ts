import type { Movement } from '@core/state';
import { montoDeGasto, montoDeIngreso } from '@core/state';
import { sumAmounts } from '@core/utils';
import { jsPDF } from 'jspdf';
import { componerInformePdf } from './pdf-compuesto-del-explorador';
import type { CifrasDelPdf, PeriodoComparativoDelPdf } from './resumen-pdf-compuesto';
import type { TextosPdfCompuesto } from './textos-pdf-compuesto';

export { TINTAS_DEL_INFORME } from './pdf-compuesto-del-explorador';
export { cifrasDelPdf, mayorCategoriaDelPdf, valorDestacadoDelPdf } from './resumen-pdf-compuesto';
export { textosPdfCompuesto } from './textos-pdf-compuesto';

export interface InformePdfDelExplorador {
  readonly titulo: string;
  readonly alcance: string;
  readonly periodo: { readonly etiqueta: string; readonly inicio: string; readonly fin: string };
  readonly filtros: readonly (readonly [string, string])[];
  readonly cuenta: (m: Movement) => string;
  readonly dinero: (importe: number) => string;
  readonly movimientos: readonly Movement[];
  readonly textos: {
    readonly cantidad: string;
    readonly fecha: string;
    readonly descripcion: string;
    readonly cuenta: string;
    readonly categoria: string;
    readonly importe: string;
    readonly ingresos: string;
    readonly gastos: string;
    readonly mensual: string;
    readonly principalesCategorias: string;
    readonly sinDatos: string;
    readonly sinCategoria: string;
  };
}

export interface GraficaPdfDelExplorador {
  readonly titulo: string;
  readonly png: string;
  readonly ancho: number;
  readonly alto: number;
  readonly periodo?: string;
  readonly nota?: string;
  readonly hallazgo?: string;
}

export interface ComposicionPdfDelExplorador {
  readonly graficas: readonly GraficaPdfDelExplorador[];
  readonly incluirTabla: boolean;
  readonly cifras?: CifrasDelPdf;
  readonly anterior?: PeriodoComparativoDelPdf;
  readonly hallazgos?: readonly string[];
  readonly etiquetas?: TextosPdfCompuesto;
}

export function crearPdfDelExplorador(informe: InformePdfDelExplorador): Blob {
  return crearPdf(informe);
}

export function crearPdfCompuestoDelExplorador(
  informe: InformePdfDelExplorador,
  composicion: ComposicionPdfDelExplorador,
): Blob {
  if (!composicion.graficas.length && !composicion.incluirTabla) {
    throw new RangeError('El informe debe incluir al menos una gráfica o la tabla.');
  }
  return componerInformePdf(informe, composicion);
}

function crearPdf(informe: InformePdfDelExplorador): Blob {
  const doc = new jsPDF({ compress: true, format: 'a4', unit: 'mm' });
  doc.setProperties({ title: informe.titulo });
  const margen = 13;
  const ancho = doc.internal.pageSize.getWidth() - margen * 2;
  const fin = doc.internal.pageSize.getHeight() - margen - 4;
  const color = { texto: '#182234', secundario: '#475569', linea: '#CBD5E1', ingreso: '#137455', gasto: '#A21D45' };
  const { textos } = informe;
  let y = margen;
  let numeroPagina = 1;
  const limpio = (valor: string) => valor.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
  const fuente = (tamano: number, enfasis = false, tinta = color.texto) => {
    doc.setFont('helvetica', enfasis ? 'bold' : 'normal');
    doc.setFontSize(tamano);
    doc.setTextColor(tinta);
  };
  const encabezado = () => {
    fuente(15, true);
    doc.text(informe.titulo, margen, y);
    y += 7;
    fuente(9, false, color.secundario);
    doc.text(limpio(informe.periodo.etiqueta + ': ' + informe.periodo.inicio + ' - ' + informe.periodo.fin), margen, y);
    y += 6;
  };
  const pie = () => {
    fuente(8, false, color.secundario);
    doc.text(String(numeroPagina), margen + ancho, fin + 6, { align: 'right' });
  };
  const nuevaPagina = () => {
    pie();
    doc.addPage();
    numeroPagina++;
    y = margen;
    encabezado();
  };
  const espacio = (alto: number) => {
    if (y + alto > fin) nuevaPagina();
  };
  const parrafo = (texto: string) => {
    fuente(9, false, color.secundario);
    const partes: string[] = doc.splitTextToSize(limpio(texto), ancho);
    for (const parte of partes) {
      espacio(4.5);
      fuente(9, false, color.secundario);
      doc.text(parte, margen, y);
      y += 4.5;
    }
  };

  encabezado();
  parrafo(informe.alcance);
  for (const [etiqueta, valor] of informe.filtros) parrafo(etiqueta + ': ' + valor);
  parrafo(textos.cantidad);
  y += 4;

  {
    const meses = new Map<string, Movement[]>();
    const categorias = new Map<string, Movement[]>();
    for (const m of informe.movimientos) {
      const mes = m.date.slice(0, 7);
      const ms = meses.get(mes) ?? [];
      ms.push(m);
      meses.set(mes, ms);
      const categoria = m.category || textos.sinCategoria;
      const cs = categorias.get(categoria) ?? [];
      cs.push(m);
      categorias.set(categoria, cs);
    }
    const total = (filas: readonly Movement[], calcular: (mov: Movement) => number) => sumAmounts(filas.map(calcular));
    const serieMensual = [...meses]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, filas]) => ({
        etiqueta: mes,
        valores: [
          { importe: total(filas, montoDeIngreso), color: color.ingreso },
          { importe: total(filas, montoDeGasto), color: color.gasto },
        ],
      }));
    const serieCategorias = [...categorias]
      .map(([categoria, filas]) => ({ etiqueta: categoria, importe: total(filas, montoDeGasto) }))
      .filter(({ importe }) => importe !== 0)
      .sort((a, b) => Math.abs(b.importe) - Math.abs(a.importe))
      .slice(0, 8)
      .map(({ etiqueta, importe }) => ({ etiqueta, valores: [{ importe, color: color.gasto }] }));

    type Serie = typeof serieMensual;
    const dibujar = (titulo: string, serie: Serie, leyenda: boolean) => {
      espacio(21);
      fuente(11, true);
      doc.text(titulo, margen, y);
      y += 5.5;
      if (leyenda) parrafo(textos.ingresos + ' / ' + textos.gastos);
      if (!serie.length) {
        parrafo(textos.sinDatos);
        y += 3;
        return;
      }
      const valores = serie.flatMap((fila) => fila.valores.map((v) => v.importe));
      const minimo = Math.min(0, ...valores);
      const maximo = Math.max(0, ...valores);
      const rango = maximo - minimo || 1;
      const largo = ancho * 0.47;
      const comienzo = margen + ancho * 0.34;
      const pos = (v: number) => comienzo + ((v - minimo) / rango) * largo;
      for (const { etiqueta, valores } of serie) {
        const alto = 3.5 + valores.length * 4.5;
        espacio(alto + 2);
        fuente(8.5);
        const etiquetaAcotada = doc.splitTextToSize(limpio(etiqueta), ancho * 0.32) as string[];
        doc.text(etiquetaAcotada.length > 1 ? etiquetaAcotada[0] + '…' : etiquetaAcotada[0], margen, y + 2.3);
        for (const { importe, color: colorBarra } of valores) {
          doc.setDrawColor(color.linea);
          doc.setLineWidth(0.2);
          doc.line(pos(0), y - 0.6, pos(0), y + 3);
          if (importe) {
            doc.setFillColor(colorBarra);
            doc.rect(Math.min(pos(importe), pos(0)), y - 0.1, Math.abs(pos(importe) - pos(0)), 2.3, 'F');
          }
          fuente(8.5);
          doc.text(limpio(informe.dinero(importe)), margen + ancho, y + 2, { align: 'right' });
          y += 4.5;
        }
        y += 3.5;
      }
      y += 3;
    };

    dibujar(textos.mensual, serieMensual, true);
    dibujar(textos.principalesCategorias, serieCategorias, false);
  }

  const anchoCol = [22, 67, 31, 31, 0];
  anchoCol[4] = ancho - anchoCol.slice(0, 4).reduce((a, b) => a + b, 0);
  const posiciones = anchoCol.map((_, i) => margen + anchoCol.slice(0, i).reduce((a, b) => a + b, 0));
  const cabeceraTabla = () => {
    doc.setFillColor('#EEF2F7');
    doc.rect(margen, y - 3.4, ancho, 6, 'F');
    fuente(8.5, true);
    [textos.fecha, textos.descripcion, textos.cuenta, textos.categoria, textos.importe].forEach((nombre, i) => {
      doc.text(nombre, posiciones[i] + (i === 4 ? anchoCol[i] - 1.3 : 1.3), y, { align: i === 4 ? 'right' : 'left' });
    });
    y += 6;
  };
  espacio(16);
  cabeceraTabla();
  for (const m of informe.movimientos) {
    fuente(8.5);
    const campos = [
      m.date,
      m.description,
      informe.cuenta(m),
      m.category || textos.sinCategoria,
      informe.dinero(m.amount),
    ].map((texto, i) => doc.splitTextToSize(limpio(texto), anchoCol[i] - 2.6) as string[]);
    let pendientes = Math.max(...campos.map((campo) => campo.length));
    let desde = 0;
    while (pendientes > 0) {
      if (y + 5 > fin || (pendientes < 12 && y + pendientes * 3.8 + 2 > fin && desde === 0)) {
        nuevaPagina();
        cabeceraTabla();
      }
      const alto = Math.min(pendientes, Math.floor((fin - y - 1) / 3.8));
      fuente(8.5);
      campos.forEach((lineas, i) => {
        lineas.slice(desde, desde + alto).forEach((linea, k) => {
          doc.text(linea, posiciones[i] + (i === 4 ? anchoCol[i] - 1.3 : 1.3), y + k * 3.8, {
            align: i === 4 ? 'right' : 'left',
          });
        });
      });
      y += alto * 3.8 + 1;
      doc.setDrawColor(color.linea);
      doc.setLineWidth(0.2);
      doc.line(margen, y - 2.6, margen + ancho, y - 2.6);
      desde += alto;
      pendientes -= alto;
    }
  }
  pie();
  return doc.output('blob');
}
