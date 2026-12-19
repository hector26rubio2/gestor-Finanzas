export const DIA = 86_400_000;

export function inicioDelMes(id: string): number {
  return Date.parse(id + '-01T00:00:00Z');
}

export function cierreDelMes(id: string): number {
  const fecha = new Date(inicioDelMes(id));
  return fecha.setUTCMonth(fecha.getUTCMonth() + 1, 0);
}

/** Encuadra el mes elegido junto con el anterior y el siguiente. */
export function contextoDelMes(id: string): RangoTemporal {
  const centro = new Date(inicioDelMes(id));
  const desde = new Date(centro);
  const hasta = new Date(centro);
  desde.setUTCMonth(centro.getUTCMonth() - 1);
  hasta.setUTCMonth(centro.getUTCMonth() + 2);
  return { desde: desde.getTime(), hasta: hasta.getTime() - 1 };
}
export function puntosDelTiempo(meses: readonly string[], valores: readonly (number | null)[], seleccionado: string) {
  return valores.slice(0, meses.length).map((valor, i) => ({
    id: meses[i],
    value: [cierreDelMes(meses[i]), valor],
    symbolSize: meses[i] === seleccionado ? 11 : 4,
  }));
}

export function montoEnPunto(valor: unknown): number | null {
  const monto = Array.isArray(valor) ? valor[1] : valor;
  return typeof monto === 'number' && Number.isFinite(monto) ? monto : null;
}

export function franjaDelMes(id: string, color: string) {
  return id
    ? {
        markArea: {
          silent: true,
          label: { show: false },
          itemStyle: { color, opacity: 0.14 },
          data: [[{ xAxis: inicioDelMes(id) }, { xAxis: cierreDelMes(id) + DIA - 1 }]],
        },
      }
    : {};
}

export interface RangoTemporal {
  desde: number;
  hasta: number;
}

export function fechasEnRango<T extends { fecha?: string }>(
  partidas: readonly T[],
  rango: RangoTemporal,
): (T & { fecha: string })[] {
  return partidas
    .filter((p): p is T & { fecha: string } => {
      if (!p.fecha) return false;
      const fecha = Date.parse(p.fecha + 'T00:00:00Z');
      return fecha >= Math.floor(rango.desde / DIA) * DIA && fecha <= rango.hasta;
    })
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function escalaTemporalDelPlan(ids: readonly string[], locale: string, color: string, fondo: string) {
  const anio = new Intl.DateTimeFormat(locale, { year: 'numeric', timeZone: 'UTC' });
  const mes = new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
  const dia = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fechaCompleta = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  const opciones = { xAxisIndex: 0, filterMode: 'none', minValueSpan: 2 * DIA, start: 0, end: 100 } as const;
  return {
    useUTC: true,
    xAxis: {
      type: 'time' as const,
      min: ids.length ? inicioDelMes(ids[0]) : undefined,
      max: ids.length ? cierreDelMes(ids[ids.length - 1]) : undefined,
      minInterval: DIA,
      splitNumber: 7,
      axisLabel: {
        color,
        hideOverlap: true,
        formatter: (timestamp: number) => {
          const fecha = new Date(timestamp);
          if (fecha.getUTCDate() !== 1) return dia.format(fecha);
          return fecha.getUTCMonth() === 0 ? anio.format(fecha) : mes.format(fecha);
        },
      },
      axisPointer: { snap: true, label: { formatter: ({ value }: { value: number }) => fechaCompleta.format(value) } },
    },
    dataZoom: ids.length
      ? [
          {
            ...opciones,
            id: 'plan-zoom-inside',
            type: 'inside',
            zoomOnMouseWheel: true,
            moveOnMouseWheel: false,
            moveOnMouseMove: true,
          },
          {
            ...opciones,
            id: 'plan-zoom-slider',
            type: 'slider',
            height: 21,
            bottom: 4,
            brushSelect: false,
            backgroundColor: fondo,
            borderColor: color,
            textStyle: { color },
            labelFormatter: (fecha: number) => fechaCompleta.format(fecha),
          },
        ]
      : [],
  };
}

/** Incluye el mes del último pago y conserva todo el horizonte si todavía queda deuda. */
export function mesesConDeuda<
  T extends { base: { saldo: number; total: number }; propuesta: { saldo: number; total: number } },
>(meses: readonly T[]): readonly T[] {
  let limite = meses.length;
  while (limite > 1) {
    const { base, propuesta } = meses[limite - 1];
    if (base.saldo || propuesta.saldo || base.total || propuesta.total) break;
    limite--;
  }
  return meses.slice(0, limite);
}
