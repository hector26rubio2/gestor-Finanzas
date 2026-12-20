import { toCsv } from '@core/utils/csv';
import type { Rango } from '@shared/historia';
import type { ComparacionDeReporte, VariacionDeReporte } from './comparacion-de-periodos';

type Traduccion = (clave: string) => string;

export function textoParaCsv(texto: string): string {
  // No interpretar etiquetas registradas por la persona como fórmulas al abrir la hoja.
  return /^\s*[=+\-@]|^[\t\r\n]/.test(texto) ? "'" + texto : texto;
}

export function csvDeComparacion(comparacion: ComparacionDeReporte, actual: Rango, t: Traduccion): readonly string[] {
  const encabezado = toCsv(
    [
      {
        actual: `${actual.start} — ${actual.end}`,
        anterior: `${comparacion.periodo.start} — ${comparacion.periodo.end}`,
      },
    ],
    [
      { header: t('reports.comparison.column.current'), value: (fila) => fila.actual },
      { header: t('reports.comparison.column.previous'), value: (fila) => fila.anterior },
    ],
  );
  if (comparacion.estado !== 'lista') {
    return [
      encabezado,
      toCsv(
        [{ estado: t(`reports.comparison.status.${comparacion.estado}`) }],
        [{ header: t('reports.comparison.title'), value: (fila) => fila.estado }],
      ),
    ];
  }

  const metricas = [
    { nombre: t('reports.legend.income'), variacion: comparacion.ingresos },
    { nombre: t('reports.legend.expense'), variacion: comparacion.gastos },
    { nombre: t('reports.kpi.net.label'), variacion: comparacion.neto },
    { nombre: t('reports.comparison.recurring'), variacion: comparacion.recurrente },
    { nombre: t('reports.comparison.unlinked'), variacion: comparacion.sinVinculo },
  ].flatMap(({ nombre, variacion }) => (variacion ? [{ nombre, ...variacion }] : []));
  const columnas = (clave: string) =>
    [
      { header: t(clave), value: (fila: VariacionDeReporte & { nombre: string }) => textoParaCsv(fila.nombre) },
      { header: t('reports.comparison.column.current'), value: (fila: VariacionDeReporte) => fila.actual },
      { header: t('reports.comparison.column.previous'), value: (fila: VariacionDeReporte) => fila.anterior },
      { header: t('reports.comparison.column.difference'), value: (fila: VariacionDeReporte) => fila.diferencia },
      {
        header: t('reports.comparison.column.percent'),
        value: (fila: VariacionDeReporte) => (fila.porcentaje === null ? '' : Math.round(fila.porcentaje * 100) / 100),
      },
    ] as const;
  return [
    encabezado,
    ...(metricas.length ? ['', toCsv(metricas, columnas('reports.comparison.column.indicator'))] : []),
    ...(comparacion.categorias.length ? ['', toCsv(comparacion.categorias, columnas('reports.csv.category'))] : []),
  ];
}
