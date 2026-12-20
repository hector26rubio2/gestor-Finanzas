import { sumAmounts } from '@core/utils';
import { jsPDF } from 'jspdf';
import type {
  ComposicionPdfDelExplorador,
  GraficaPdfDelExplorador,
  InformePdfDelExplorador,
} from './pdf-del-explorador';
import { textosPdfCompuesto } from './textos-pdf-compuesto';

export const TINTAS_DEL_INFORME = ['#173F69', '#007583', '#945510', '#69419D', '#1B694F', '#A42351'] as const;

const C = {
  titulo: '#142D4A',
  texto: '#1A2D45',
  suave: '#45566B',
  linea: '#D7E2EE',
  fondo: '#F5F8FC',
  blanco: '#FFFFFF',
  acentos: [TINTAS_DEL_INFORME[1], TINTAS_DEL_INFORME[2], TINTAS_DEL_INFORME[3]],
};

function validarPng(grafica: GraficaPdfDelExplorador): void {
  if (
    !grafica.png.startsWith('data:image/png;base64,iVBORw0KGgo') ||
    grafica.png.length > 12 * 1024 * 1024 ||
    !Number.isInteger(grafica.ancho) ||
    !Number.isInteger(grafica.alto) ||
    grafica.ancho <= 0 ||
    grafica.alto <= 0 ||
    grafica.ancho > 16384 ||
    grafica.alto > 16384 ||
    grafica.ancho * grafica.alto > 25_000_000
  )
    throw new TypeError('La gráfica debe ser un PNG local con dimensiones válidas.');

  const cabecera = Uint8Array.from(atob(grafica.png.slice(22, 54)), (byte) => byte.charCodeAt(0));
  const dimensiones = new DataView(cabecera.buffer);
  if (
    cabecera.length !== 24 ||
    dimensiones.getUint32(12) !== 0x49484452 ||
    dimensiones.getUint32(16) !== grafica.ancho ||
    dimensiones.getUint32(20) !== grafica.alto
  ) {
    throw new TypeError('Las dimensiones suministradas no coinciden con el PNG.');
  }
}

function limpia(valor: string): string {
  // Helvetica del PDF no cubre todos los símbolos de separadores Unicode.
  return valor.replace(/[\u0000-\u001f\u007f-\u009f\u00a0\u202f]/g, ' ').replace(/\u2212/g, '-');
}

export function componerInformePdf(informe: InformePdfDelExplorador, composicion: ComposicionPdfDelExplorador): Blob {
  for (const grafica of composicion.graficas) validarPng(grafica);
  const doc = new jsPDF({ compress: true, format: 'a4', unit: 'mm' });
  const t = composicion.etiquetas ?? textosPdfCompuesto('es');
  const M = 16;
  const W = doc.internal.pageSize.getWidth() - M * 2;
  const H = doc.internal.pageSize.getHeight();
  const LIMITE = H - 19;
  const { textos, periodo } = informe;
  const periodoImpreso = periodo.inicio + ' - ' + periodo.fin;
  doc.setProperties({ title: informe.titulo, subject: t.documento });
  let y = 26;
  let seccion = t.resumen;

  const fuente = (pt: number, bold = false, tinta = C.texto) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(pt);
    doc.setTextColor(tinta);
  };
  const imprimir = (text: string, x: number, posicionY: number, align: 'left' | 'right' = 'left') =>
    doc.text(limpia(text), x, posicionY, { align });
  const partir = (texto: string, ancho: number, limite = Infinity): string[] => {
    const lineas: string[] = doc.splitTextToSize(limpia(texto), ancho);
    if (lineas.length > limite) return [...lineas.slice(0, limite - 1), lineas[limite - 1].trimEnd() + '…'];
    return lineas;
  };
  const linea = (posicionY: number) => {
    doc.setDrawColor(C.linea);
    doc.setLineWidth(0.22);
    doc.line(M, posicionY, M + W, posicionY);
  };
  const encabezado = () => {
    doc.setFillColor(C.titulo);
    doc.rect(0, 0, M + W + M, 2.8, 'F');
    fuente(9, true, C.titulo);
    imprimir('GESTOR FINANZAS', M, 12.8);
    fuente(8, false, C.suave);
    imprimir(t.documento, M + W, 12.8, 'right');
    linea(16.5);
  };
  const pagina = (conEtiqueta = true) => {
    doc.addPage();
    encabezado();
    y = 26;
    if (conEtiqueta) {
      fuente(8, true, C.suave);
      imprimir(seccion, M, y);
      y += 7;
    }
  };
  const espacio = (alto: number) => {
    if (y + alto > LIMITE) pagina();
  };
  const titulo = (texto: string) => {
    fuente(13, true, C.titulo);
    imprimir(texto, M, y + 3.4);
    y += 8;
  };
  const parrafo = (texto: string, pt = 9.2, color = C.suave) => {
    fuente(pt, false, color);
    const lineas = partir(texto, W);
    for (const parte of lineas) {
      espacio(4.5);
      fuente(pt, false, color);
      imprimir(parte, M, y + 2.9);
      y += 4.6;
    }
  };
  const tablaCeldas = (celdas: readonly string[], x: readonly number[], py: number) => {
    celdas.forEach((celda, i) => imprimir(celda, x[i], py, i ? 'right' : 'left'));
  };

  encabezado();
  fuente(25, true, C.titulo);
  for (const parte of partir(informe.titulo, W, 4)) {
    imprimir(parte, M, y + 6.5);
    y += 10;
  }
  y += 2;
  fuente(10.5, true, C.titulo);
  imprimir(periodo.etiqueta + ': ' + periodoImpreso, M, y + 3.6);
  y += 8;
  parrafo(informe.alcance);
  for (const [clave, valor] of informe.filtros) parrafo(clave + ': ' + valor);
  parrafo(textos.cantidad);
  y += 5;

  const cifras = composicion.cifras;
  if (cifras) {
    const datos = [
      { clave: 'ingresos', nombre: textos.ingresos },
      { clave: 'gastos', nombre: textos.gastos },
      { clave: 'neto', nombre: t.neto },
    ] as const;
    espacio(42);
    titulo(t.resumen);
    const tarjetaW = (W - 8) / 3;
    datos.forEach(({ clave, nombre }, n) => {
      const x = M + n * (tarjetaW + 4);
      const tinta = C.acentos[n];
      doc.setFillColor(C.fondo);
      doc.roundedRect(x, y, tarjetaW, 21, 1.6, 1.6, 'F');
      doc.setFillColor(tinta);
      doc.rect(x + 0.4, y + 2, 1.2, 17, 'F');
      fuente(9, true, C.suave);
      imprimir(nombre, x + 4.5, y + 6.5);
      const valor = informe.dinero(cifras[clave]);
      fuente(15.5, true, tinta);
      if (doc.getTextWidth(limpia(valor)) > tarjetaW - 9) fuente(11, true, tinta);
      imprimir(valor, x + 4.5, y + 15.1);
    });
    y += 24;
    parrafo(t.metodologia, 8.3);
    y += 6;

    const anterior = composicion.anterior;
    if (anterior) {
      espacio(57);
      titulo(t.comparacion);
      parrafo(t.referencia + ': ' + anterior.inicio + ' - ' + anterior.fin + '. ' + t.notaComparacion, 8.3);
      y += 3;
      const x = [M + 2.5, M + W * 0.55, M + W * 0.77, M + W - 2.5];
      doc.setFillColor(C.titulo);
      doc.rect(M, y, W, 7, 'F');
      fuente(8.5, true, C.blanco);
      tablaCeldas(['', t.base, t.referencia, t.variacion], x, y + 4.8);
      y += 7;
      datos.forEach(({ clave, nombre }, i) => {
        if (i % 2 === 0) {
          doc.setFillColor(C.fondo);
          doc.rect(M, y, W, 7.2, 'F');
        }
        const diferencia = sumAmounts([cifras[clave], -anterior.cifras[clave]]);
        fuente(8.7);
        tablaCeldas(
          [
            nombre,
            informe.dinero(cifras[clave]),
            informe.dinero(anterior.cifras[clave]),
            (diferencia > 0 ? '+' : '') + informe.dinero(diferencia),
          ],
          x,
          y + 4.7,
        );
        y += 7.2;
      });
      linea(y);
      y += 5;
    }
  }
  if (composicion.hallazgos?.length) {
    espacio(20);
    titulo(t.hallazgos);
    for (const hallazgo of composicion.hallazgos) parrafo(hallazgo, 9, C.texto);
    y += 4;
  }

  if (composicion.graficas.length) {
    seccion = t.graficas;
    for (const [i, grafica] of composicion.graficas.entries()) {
      fuente(12, true, C.titulo);
      const tituloGrafica = partir(grafica.titulo, W - 15, 3);
      fuente(8.5, false, C.suave);
      const pies = [grafica.periodo && t.periodoGrafica + ': ' + grafica.periodo, grafica.nota, grafica.hallazgo]
        .filter((dato): dato is string => !!dato)
        .flatMap((dato) => partir(dato, W - 10, 3));
      const altoTituloDeSeccion = i === 0 ? 8 : 0;
      const sobrecarga = 22 + tituloGrafica.length * 5 + pies.length * 4.2 + altoTituloDeSeccion;
      const disponible = LIMITE - y - sobrecarga;
      // Si falta poco, ajusta la imagen sin reducirla por debajo de un tamaño legible.
      const altoPreferido = disponible >= 67 ? Math.min(100, disponible) : 100;
      const escala = Math.min((W - 8) / grafica.ancho, altoPreferido / grafica.alto);
      const alto = grafica.alto * escala;
      const ancho = grafica.ancho * escala;
      const altoTarjeta = 15 + tituloGrafica.length * 5 + alto + pies.length * 4.2;
      if (i === 0) {
        if (y + altoTarjeta + 7 + altoTituloDeSeccion > LIMITE) pagina(false);
        titulo(t.graficas);
      } else {
        espacio(altoTarjeta + 7);
      }
      doc.setDrawColor(C.linea);
      doc.roundedRect(M, y, W, altoTarjeta, 1.8, 1.8, 'S');
      doc.setFillColor(TINTAS_DEL_INFORME[i % TINTAS_DEL_INFORME.length]);
      doc.roundedRect(M + 4, y + 5, 7, 6.4, 0.9, 0.9, 'F');
      fuente(8.4, true, C.blanco);
      imprimir(String(i + 1).padStart(2, '0'), M + 5.4, y + 9.5);
      fuente(12, true, C.titulo);
      tituloGrafica.forEach((parte, k) => imprimir(parte, M + 14, y + 9.4 + 5 * k));
      const imagenY = y + 12 + tituloGrafica.length * 5;
      doc.addImage(grafica.png, 'PNG', M + (W - ancho) / 2, imagenY, ancho, alto, undefined, 'FAST');
      fuente(8.5, false, C.suave);
      pies.forEach((p, k) => imprimir(p, M + 5, imagenY + alto + 2.4 + k * 4.2));
      y += altoTarjeta + 7;
    }
  }

  if (composicion.incluirTabla) {
    const cols = [22, 62, 34, 30, W - 148];
    const posiciones = cols.map((_, i) => M + cols.slice(0, i).reduce((a, b) => a + b, 0));
    const celda = (texto: string, i: number, fy: number) => {
      imprimir(texto, posiciones[i] + (i === 4 ? cols[i] - 1.7 : 1.7), fy, i === 4 ? 'right' : 'left');
    };
    seccion = t.anexo;
    if (composicion.graficas.length || y + 45 > LIMITE) pagina();
    else titulo(t.anexo);
    parrafo(t.notaAnexo);
    y += 3;
    const cabecera = () => {
      doc.setFillColor(C.titulo);
      doc.rect(M, y, W, 7.2, 'F');
      fuente(8.4, true, C.blanco);
      [textos.fecha, textos.descripcion, textos.cuenta, textos.categoria, textos.importe].forEach((nombre, i) =>
        celda(nombre, i, y + 4.8),
      );
      y += 7.2;
    };
    cabecera();
    if (!informe.movimientos.length) parrafo(textos.sinDatos);
    const altoLinea = 3.45;
    const relleno = 1.65;
    for (const [indice, m] of informe.movimientos.entries()) {
      fuente(8.3);
      const datos = [
        m.date,
        m.description,
        informe.cuenta(m),
        m.category || textos.sinCategoria,
        informe.dinero(m.amount),
      ].map((campo, i) => partir(campo, cols[i] - 3.4));
      const lineas = Math.max(1, ...datos.map((v) => v.length));
      for (let desde = 0; desde < lineas;) {
        if (
          y + altoLinea + relleno > LIMITE ||
          (desde === 0 && lineas < 12 && y + lineas * altoLinea + relleno > LIMITE)
        ) {
          pagina();
          cabecera();
        }
        const filas = Math.min(lineas - desde, Math.floor((LIMITE - y - relleno) / altoLinea));
        const alto = filas * altoLinea + relleno;
        if (indice % 2 === 0) {
          doc.setFillColor(C.fondo);
          doc.rect(M, y, W, alto, 'F');
        }
        fuente(8.3);
        datos.forEach((partes, i) =>
          partes.slice(desde, desde + filas).forEach((dato, k) => celda(dato, i, y + 3.35 + k * altoLinea)),
        );
        y += alto;
        linea(y);
        desde += filas;
      }
    }
  }
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    linea(H - 15);
    fuente(8.3, false, C.suave);
    imprimir(periodoImpreso, M, H - 9.5);
    imprimir(t.pagina + ' ' + p + ' / ' + paginas, M + W, H - 9.5, 'right');
  }
  return doc.output('blob');
}
