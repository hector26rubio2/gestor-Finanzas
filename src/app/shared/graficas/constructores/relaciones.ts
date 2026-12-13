import { clasificar } from '@core/state/economia';
import type { ChartOption, TablaDeEnlaces } from '@ui/chart';
import { agregar, enlaces, etiquetaDeDimension, sinPrefijo } from '@shared/graficas/datos';
import { Pedido, dimension2De, dimensionDe, formatoDe, limiteDe, medidaDe } from '@shared/graficas/entorno';
import { cifraCorta, colores, conAlfa, herramientas } from '@shared/graficas/estilo';
import type { Enlace } from '@shared/graficas/modelo';

const tablaDe = (pedido: Pedido, lista: readonly Enlace[]): TablaDeEnlaces => ({
  filas: lista.map((e) => ({ origen: sinPrefijo(e.source), destino: sinPrefijo(e.target), valor: e.value })),
  formato: formatoDe(pedido),
  locale: pedido.entorno.ctx.locale,
});

export function sankey(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const red = enlaces(
    movs,
    dimensionDe(config, 'account'),
    dimension2De(config, 'category'),
    medidaDe(config),
    entorno.ctx,
    limiteDe(config, 30),
  );
  const vertical = config.variant === 'vertical';
  const paleta = colores(palette);
  return {
    tooltip: {
      trigger: 'item' as const,
      formatter: (p: { dataType: string; name: string; value: number; data: { source?: string; target?: string } }) =>
        p.dataType === 'edge'
          ? `${sinPrefijo(p.data.source ?? '')} → ${sinPrefijo(p.data.target ?? '')}<br/><b>${formato(p.value)}</b>`
          : `${sinPrefijo(p.name)}<br/><b>${formato(p.value)}</b>`,
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDe(pedido, red.enlaces),
    series: [
      {
        type: 'sankey' as const,
        orient: vertical ? ('vertical' as const) : ('horizontal' as const),
        left: 8,
        right: vertical ? 8 : 110,
        top: 12,
        bottom: vertical ? 40 : 12,
        nodeGap: 10,
        nodeWidth: 14,
        draggable: true,
        emphasis: { focus: 'adjacency' as const },
        label: { color: palette.text, fontSize: 12, formatter: (p: { name: string }) => sinPrefijo(p.name) },
        lineStyle: { color: 'source' as const, curveness: 0.5, opacity: 0.3 },
        itemStyle: { borderWidth: 0, borderRadius: 3 },
        data: red.nodos.map((nombre, i) => ({ name: nombre, itemStyle: { color: paleta[i % paleta.length] } })),
        links: red.enlaces,
      },
    ],
  };
}

export function cuerdas(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const red = enlaces(
    movs,
    dimensionDe(config, 'account'),
    dimension2De(config, 'category'),
    medidaDe(config),
    entorno.ctx,
    limiteDe(config, 24),
  );
  const paleta = colores(palette);
  return {
    tooltip: {
      trigger: 'item' as const,
      formatter: (p: { dataType?: string; name: string; value: number; data: { source?: string; target?: string } }) =>
        p.dataType === 'edge'
          ? `${sinPrefijo(p.data.source ?? '')} ↔ ${sinPrefijo(p.data.target ?? '')}<br/><b>${formato(p.value)}</b>`
          : `${sinPrefijo(p.name)}`,
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDe(pedido, red.enlaces),
    series: [
      {
        type: 'chord' as const,
        radius: ['70%', '78%'],
        center: ['50%', '52%'],
        padAngle: 2,
        minAngle: 4,
        clockwise: true,
        label: {
          show: true,
          color: palette.text,
          fontSize: 12,
          formatter: (p: { name: string }) => sinPrefijo(p.name),
        },
        lineStyle: { color: 'source' as const, opacity: 0.35 },
        emphasis: { focus: 'adjacency' as const },
        data: red.nodos.map((nombre, i) => ({ name: nombre, itemStyle: { color: paleta[i % paleta.length] } })),
        links: red.enlaces,
      },
    ],
  } as ChartOption;
}

export function grafo(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const red = enlaces(
    movs,
    dimensionDe(config, 'person'),
    dimension2De(config, 'category'),
    medidaDe(config),
    entorno.ctx,
    limiteDe(config, 40),
  );
  const pesos = new Map<string, number>();
  for (const e of red.enlaces) {
    pesos.set(e.source, (pesos.get(e.source) ?? 0) + e.value);
    pesos.set(e.target, (pesos.get(e.target) ?? 0) + e.value);
  }
  const mayor = Math.max(1, ...pesos.values());
  const circular = config.variant === 'circular';
  const paleta = colores(palette);
  return {
    color: paleta,
    legend: {
      type: 'scroll' as const,
      top: 0,
      right: 0,
      textStyle: { color: palette.muted },
      pageTextStyle: { color: palette.muted },
      icon: 'circle',
      data: [entorno.ctx.t('charts.graph.origin'), entorno.ctx.t('charts.graph.target')],
    },
    tooltip: {
      formatter: (p: { dataType: string; name: string; value: number; data: { source?: string; target?: string } }) =>
        p.dataType === 'edge'
          ? `${sinPrefijo(p.data.source ?? '')} — ${sinPrefijo(p.data.target ?? '')}<br/><b>${formato(p.value)}</b>`
          : `${sinPrefijo(p.name)}<br/><b>${formato(pesos.get(p.name) ?? 0)}</b>`,
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDe(pedido, red.enlaces),
    series: [
      {
        type: 'graph' as const,
        layout: circular ? ('circular' as const) : ('force' as const),
        circular: { rotateLabel: true },
        force: { repulsion: 220, edgeLength: [50, 140], gravity: 0.08 },
        roam: true,
        draggable: true,
        categories: [{ name: entorno.ctx.t('charts.graph.origin') }, { name: entorno.ctx.t('charts.graph.target') }],
        label: {
          show: true,
          position: 'right' as const,
          color: palette.text,
          fontSize: 12,
          formatter: (p: { name: string }) => sinPrefijo(p.name),
        },
        lineStyle: { color: 'source' as const, curveness: 0.25, opacity: 0.5 },
        emphasis: { focus: 'adjacency' as const, lineStyle: { width: 4 } },
        data: red.nodos.map((nombre) => ({
          name: nombre,
          category: nombre.startsWith('o|') ? 0 : 1,
          value: pesos.get(nombre) ?? 0,
          symbolSize: 12 + ((pesos.get(nombre) ?? 0) / mayor) * 34,
        })),
        links: red.enlaces.map((e) => ({ ...e, lineStyle: { width: 1 + (e.value / mayor) * 6 } })),
      },
    ],
  };
}

export function paralelas(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const ctx = entorno.ctx;
  const ejesCategoricos = (['category', 'account', 'kind'] as const).map((dim) => ({
    dim,
    valores: agregar(movs, dim, 'count', ctx)
      .slice(0, 12)
      .map((d) => d.label),
  }));
  const muestra = [...movs].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)).slice(0, limiteDe(config, 250));
  const ejes = [
    ...ejesCategoricos.map((e, i) => ({
      dim: i,
      name: ctx.t(`dashboard.dimension.${e.dim}`),
      type: 'category' as const,
      data: e.valores,
    })),
    { dim: 3, name: ctx.t('charts.parallel.day'), type: 'value' as const, min: 1, max: 31 },
    { dim: 4, name: ctx.t('charts.parallel.amount'), type: 'value' as const, formato: true },
  ];
  const datos = muestra
    .map((m) => {
      const valores = ejesCategoricos.map((e) => etiquetaDeDimension(m, e.dim, ctx).label);
      return valores.every((valor, i) => ejesCategoricos[i].valores.includes(valor))
        ? {
            value: [...valores, Number(m.date.slice(8, 10)), Math.abs(m.amount)],
            lineStyle: { color: clasificar(m).flujo !== 'sale' ? palette.success : palette.danger },
          }
        : null;
    })
    .filter((fila) => fila !== null);
  return {
    parallelAxis: ejes.map(({ ...eje }) => ({
      ...Object.fromEntries(Object.entries(eje).filter(([clave]) => clave !== 'formato')),
      nameTextStyle: { color: palette.muted, fontSize: 12 },
      axisLine: { lineStyle: { color: palette.line } },
      axisLabel: { color: palette.muted, fontSize: 12, ...('formato' in eje ? { formatter: cifraCorta } : {}) },
    })),
    parallel: {
      left: 60,
      right: 80,
      top: 36,
      bottom: 24,
      parallelAxisDefault: { nameLocation: 'end' as const, nameGap: 12 },
    },
    tooltip: { trigger: 'item' as const },
    toolbox: herramientas(palette, entorno.titulo),
    series: [
      {
        type: 'parallel' as const,
        smooth: true,
        lineStyle: { width: 1.2, opacity: 0.45 },
        emphasis: { lineStyle: { width: 3, opacity: 1, color: conAlfa(palette.accent, 1) } },
        data: datos,
      },
    ],
  };
}

export function flujos(pedido: Pedido): ChartOption {
  const { config, movs, entorno } = pedido;
  const { palette } = entorno;
  const formato = formatoDe(pedido);
  const red = enlaces(
    movs,
    dimensionDe(config, 'account'),
    dimension2De(config, 'category'),
    medidaDe(config),
    entorno.ctx,
    limiteDe(config, 20),
  );
  const origenes = [...new Set(red.enlaces.map((e) => e.source))];
  const destinos = [...new Set(red.enlaces.map((e) => e.target))];
  const alturaDe = (indice: number, total: number) => 1 - (indice + 0.5) / total;
  const puntos = new Map<string, [number, number]>([
    ...origenes.map((nombre, i) => [nombre, [0, alturaDe(i, origenes.length)]] as [string, [number, number]]),
    ...destinos.map((nombre, i) => [nombre, [1, alturaDe(i, destinos.length)]] as [string, [number, number]]),
  ]);
  const mayor = Math.max(1, ...red.enlaces.map((e) => e.value));
  const paleta = colores(palette);
  const colorDe = (origen: string) => paleta[origenes.indexOf(origen) % paleta.length];
  const eje = { type: 'value' as const, show: false };
  return {
    grid: { top: 36, right: 110, bottom: 12, left: 110 },
    xAxis: { ...eje, min: 0, max: 1 },
    yAxis: { ...eje, min: 0, max: 1.2 },
    tooltip: {
      trigger: 'item' as const,
      formatter: (p: { name: string; data: { source?: string; target?: string; valor?: number } }) =>
        p.data.source
          ? `${sinPrefijo(p.data.source)} → ${sinPrefijo(p.data.target ?? '')}<br/><b>${formato(p.data.valor ?? 0)}</b>`
          : sinPrefijo(p.name),
    },
    toolbox: herramientas(palette, entorno.titulo),
    tablaAlternativa: tablaDe(pedido, red.enlaces),
    series: [
      {
        type: 'lines' as const,
        coordinateSystem: 'cartesian2d' as const,
        clip: false,
        symbol: ['none', 'arrow'],
        symbolSize: 9,
        lineStyle: { curveness: config.variant === 'straight' ? 0 : 0.08, opacity: 0.55 },
        data: red.enlaces.map((e) => ({
          source: e.source,
          target: e.target,
          valor: e.value,
          coords: [puntos.get(e.source)!, puntos.get(e.target)!],
          lineStyle: { color: colorDe(e.source), width: 1 + (e.value / mayor) * 7 },
        })),
      },
      {
        type: 'scatter' as const,
        symbolSize: 12,
        z: 3,
        label: {
          show: true,
          color: palette.text,
          fontSize: 12,
          width: 96,
          overflow: 'truncate' as const,
          formatter: (p: { name: string }) => sinPrefijo(p.name),
        },
        data: [...puntos].map(([nombre, punto]) => ({
          name: nombre,
          value: punto,
          label: { position: punto[0] === 0 ? ('left' as const) : ('right' as const) },
          itemStyle: { color: punto[0] === 0 ? colorDe(nombre) : palette.muted },
        })),
      },
    ],
  } as unknown as ChartOption;
}
